package main

import (
	"database/sql"
	"flag"
	"fmt"
	"log"
	"os"
	"time"

	"github.com/Fantick2525/Todo-List/backend/internal/database"
	"github.com/joho/godotenv"
)

func printHelp() {
	fmt.Println(`TaskBoard CLI — консольная утилита управления задачами

Использование:
  cli <команда> [флаги]

Доступные команды:
  stats       Показать статистику пользователей, проектов и задач
  list        Вывести список задач (--user, --status)
  create      Создать задачу (--user, --name, --desc, --priority)
  purge-trash Очистить корзину удалённых задач (--user)
  help        Показать справку`)
}

func resolveUserID(login string) (int, error) {
	var id int
	err := database.DB.QueryRow(`SELECT id FROM users WHERE login = $1`, login).Scan(&id)
	if err == sql.ErrNoRows {
		return 0, fmt.Errorf("пользователь %q не найден", login)
	}
	return id, err
}

func cmdStats(args []string) {
	fs := flag.NewFlagSet("stats", flag.ExitOnError)
	userLogin := fs.String("user", "", "Логин пользователя (необязательно)")
	fs.Parse(args)

	var usersCount, projectsCount, total, active, completed, deleted, overdue int
	database.DB.QueryRow(`SELECT COUNT(*) FROM users`).Scan(&usersCount)

	if *userLogin != "" {
		uid, err := resolveUserID(*userLogin)
		if err != nil {
			log.Fatal(err)
		}
		database.DB.QueryRow(`SELECT COUNT(*) FROM projects WHERE user_id=$1`, uid).Scan(&projectsCount)
		database.DB.QueryRow(`SELECT COUNT(*) FROM tasks WHERE user_id=$1`, uid).Scan(&total)
		database.DB.QueryRow(`SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND status='active'`, uid).Scan(&active)
		database.DB.QueryRow(`SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND status='completed'`, uid).Scan(&completed)
		database.DB.QueryRow(`SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND status='deleted'`, uid).Scan(&deleted)
		database.DB.QueryRow(`SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND status='active' AND deadline IS NOT NULL AND deadline < NOW()`, uid).Scan(&overdue)
		fmt.Printf("Статистика пользователя %s:\n", *userLogin)
	} else {
		database.DB.QueryRow(`SELECT COUNT(*) FROM projects`).Scan(&projectsCount)
		database.DB.QueryRow(`SELECT COUNT(*) FROM tasks`).Scan(&total)
		database.DB.QueryRow(`SELECT COUNT(*) FROM tasks WHERE status='active'`).Scan(&active)
		database.DB.QueryRow(`SELECT COUNT(*) FROM tasks WHERE status='completed'`).Scan(&completed)
		database.DB.QueryRow(`SELECT COUNT(*) FROM tasks WHERE status='deleted'`).Scan(&deleted)
		database.DB.QueryRow(`SELECT COUNT(*) FROM tasks WHERE status='active' AND deadline IS NOT NULL AND deadline < NOW()`).Scan(&overdue)
		fmt.Printf("Общая статистика TaskBoard (пользователей: %d):\n", usersCount)
	}

	fmt.Printf("  Проектов:   %d\n", projectsCount)
	fmt.Printf("  Всего задач: %d\n", total)
	fmt.Printf("  Активных:   %d (просрочено: %d)\n", active, overdue)
	fmt.Printf("  Выполнено:  %d\n", completed)
	fmt.Printf("  В корзине:  %d\n", deleted)
}

func cmdList(args []string) {
	fs := flag.NewFlagSet("list", flag.ExitOnError)
	userLogin := fs.String("user", "", "Фильтр по логину пользователя")
	status := fs.String("status", "", "Фильтр по статусу (active|completed|deleted)")
	fs.Parse(args)

	query := `SELECT t.id, u.login, t.name, t.priority, t.status, t.deadline FROM tasks t LEFT JOIN users u ON u.id = t.user_id WHERE 1=1`
	params := []interface{}{}
	idx := 1

	if *userLogin != "" {
		query += fmt.Sprintf(" AND u.login = $%d", idx)
		params = append(params, *userLogin)
		idx++
	}
	if *status != "" {
		query += fmt.Sprintf(" AND t.status = $%d", idx)
		params = append(params, *status)
		idx++
	}
	query += " ORDER BY t.id DESC LIMIT 50"

	rows, err := database.DB.Query(query, params...)
	if err != nil {
		log.Fatal("Ошибка чтения задач:", err)
	}
	defer rows.Close()

	fmt.Printf("%-5s %-16s %-10s %-10s %-12s %s\n", "ID", "Пользователь", "Приоритет", "Статус", "Дедлайн", "Название")
	fmt.Println("--------------------------------------------------------------------------------")
	for rows.Next() {
		var id int
		var login, name, prio, st string
		var deadline sql.NullTime
		if err := rows.Scan(&id, &login, &name, &prio, &st, &deadline); err != nil {
			continue
		}
		dl := "—"
		if deadline.Valid {
			dl = deadline.Time.Format("2006-01-02")
		}
		fmt.Printf("%-5d %-16s %-10s %-10s %-12s %s\n", id, login, prio, st, dl, name)
	}
}

func cmdCreate(args []string) {
	fs := flag.NewFlagSet("create", flag.ExitOnError)
	userLogin := fs.String("user", "", "Логин владельца задачи (обязательно)")
	name := fs.String("name", "", "Название задачи (обязательно)")
	desc := fs.String("desc", "", "Описание задачи")
	priority := fs.String("priority", "medium", "Приоритет (low|medium|high)")
	fs.Parse(args)

	if *userLogin == "" || *name == "" {
		log.Fatal("Укажите --user и --name")
	}
	uid, err := resolveUserID(*userLogin)
	if err != nil {
		log.Fatal(err)
	}

	var id int
	err = database.DB.QueryRow(
		`INSERT INTO tasks (user_id, name, description, priority, status, project_id, subtasks, date_created)
		 VALUES ($1, $2, $3, $4, 'active', '', '[]'::jsonb, $5) RETURNING id`,
		uid, *name, *desc, *priority, time.Now(),
	).Scan(&id)
	if err != nil {
		log.Fatal("Ошибка создания задачи:", err)
	}
	fmt.Printf("Задача #%d («%s») успешно создана для пользователя %s\n", id, *name, *userLogin)
}

func cmdPurgeTrash(args []string) {
	fs := flag.NewFlagSet("purge-trash", flag.ExitOnError)
	userLogin := fs.String("user", "", "Логин пользователя (если не указан — для всех)")
	fs.Parse(args)

	var res sql.Result
	var err error
	if *userLogin != "" {
		uid, errUser := resolveUserID(*userLogin)
		if errUser != nil {
			log.Fatal(errUser)
		}
		res, err = database.DB.Exec(`DELETE FROM tasks WHERE user_id=$1 AND status='deleted'`, uid)
	} else {
		res, err = database.DB.Exec(`DELETE FROM tasks WHERE status='deleted'`)
	}
	if err != nil {
		log.Fatal("Ошибка очистки корзины:", err)
	}
	cnt, _ := res.RowsAffected()
	fmt.Printf("Удалено задач из корзины: %d\n", cnt)
}

func main() {
	if len(os.Args) < 2 {
		printHelp()
		return
	}

	cmd := os.Args[1]
	if cmd == "help" || cmd == "-h" || cmd == "--help" {
		printHelp()
		return
	}

	_ = godotenv.Load(".env")
	database.InitDB()

	switch cmd {
	case "stats":
		cmdStats(os.Args[2:])
	case "list":
		cmdList(os.Args[2:])
	case "create":
		cmdCreate(os.Args[2:])
	case "purge-trash":
		cmdPurgeTrash(os.Args[2:])
	default:
		fmt.Printf("Неизвестная команда: %s\n\n", cmd)
		printHelp()
		os.Exit(1)
	}
}
