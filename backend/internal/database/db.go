package database

import (
	"database/sql"
	"fmt"
	"log"
	"os"

	_ "github.com/lib/pq"
)

var DB *sql.DB

func InitDB() {
	dsn := fmt.Sprintf("host=%s port=%s user=%s password=%s dbname=%s sslmode=disable",
		os.Getenv("DB_HOST"), os.Getenv("DB_PORT"), os.Getenv("DB_USER"), os.Getenv("DB_PASSWORD"), os.Getenv("DB_NAME"))

	var err error
	DB, err = sql.Open("postgres", dsn)
	if err != nil {
		log.Fatal("Ошибка подключения к БД:", err)
	}

	if err = DB.Ping(); err != nil {
		log.Fatal("База данных не отвечает:", err)
	}
	fmt.Println("Успешно подключились к PostgreSQL!")

	// 1. Создаем таблицу пользователей
	queryUsers := `
	CREATE TABLE IF NOT EXISTS users (
		id SERIAL PRIMARY KEY,
		login VARCHAR(50) UNIQUE NOT NULL,
		email VARCHAR(100) UNIQUE NOT NULL,
		password VARCHAR(100) NOT NULL,
		name VARCHAR(120) DEFAULT '',
		phone VARCHAR(30) DEFAULT '',
		avatar TEXT DEFAULT '',
		notification_settings JSONB DEFAULT '{"emailNotifications":false,"pushNotifications":true,"deadlineReminders":true,"boardChanges":false}'::jsonb,
		date_created TIMESTAMP DEFAULT CURRENT_TIMESTAMP
	);
	ALTER TABLE users ADD COLUMN IF NOT EXISTS name VARCHAR(120) DEFAULT '';
	ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(30) DEFAULT '';
	ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar TEXT DEFAULT '';
	ALTER TABLE users ADD COLUMN IF NOT EXISTS notification_settings JSONB DEFAULT '{"emailNotifications":false,"pushNotifications":true,"deadlineReminders":true,"boardChanges":false}'::jsonb;`
	_, err = DB.Exec(queryUsers)
	if err != nil {
		log.Fatal("Ошибка создания таблицы users:", err)
	}
	fmt.Println("Таблица users готова к работе!")

	// 2. Создаем таблицу задач
	queryTasks := `
	CREATE TABLE IF NOT EXISTS tasks (
		id SERIAL PRIMARY KEY,
		user_id INT NOT NULL,
		name VARCHAR(255) NOT NULL,
		description TEXT,
		deadline TIMESTAMP,
		priority VARCHAR(20) DEFAULT 'medium',
		status VARCHAR(20) DEFAULT 'active',
		project_id VARCHAR(100) DEFAULT '',
		subtasks JSONB DEFAULT '[]'::jsonb,
		date_created TIMESTAMP DEFAULT CURRENT_TIMESTAMP
	);
	ALTER TABLE tasks ADD COLUMN IF NOT EXISTS project_id VARCHAR(100) DEFAULT '';
	ALTER TABLE tasks ADD COLUMN IF NOT EXISTS subtasks JSONB DEFAULT '[]'::jsonb;`
	_, err = DB.Exec(queryTasks)
	if err != nil {
		log.Fatal("Ошибка создания таблицы tasks:", err)
	}
	fmt.Println("Таблица tasks готова к работе!")

	// 3. Создаем таблицу проектов (папок)
	queryProjects := `
	CREATE TABLE IF NOT EXISTS projects (
		id VARCHAR(100) PRIMARY KEY,
		user_id INT NOT NULL,
		name VARCHAR(120) NOT NULL,
		date_created TIMESTAMP DEFAULT CURRENT_TIMESTAMP
	);`
	_, err = DB.Exec(queryProjects)
	if err != nil {
		log.Fatal("Ошибка создания таблицы projects:", err)
	}
	fmt.Println("Таблица projects готова к работе!")
}
