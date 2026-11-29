package handlers

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/Fantick2525/Todo-List/backend/internal/database"
	"github.com/Fantick2525/Todo-List/backend/internal/models"
	"github.com/Fantick2525/Todo-List/backend/internal/ws"
)

type TaskHandler struct {
	Hub *ws.Hub
}

func (h *TaskHandler) emit(userID int, action, message string) {
	if h.Hub != nil {
		h.Hub.Broadcast(userID, ws.Event{
			Type:    "tasks_updated",
			Action:  action,
			Message: message,
		})
	}
}

// 1. СОЗДАНИЕ ЗАДАЧИ
func (h *TaskHandler) CreateTask(w http.ResponseWriter, r *http.Request) {
	userIDStr, ok := r.Context().Value("userID").(string)
	if !ok {
		http.Error(w, "Неавторизованный доступ", http.StatusUnauthorized)
		return
	}
	userID, _ := strconv.Atoi(userIDStr)

	var task models.Task
	if err := json.NewDecoder(r.Body).Decode(&task); err != nil {
		http.Error(w, "Неверный формат данных", http.StatusBadRequest)
		return
	}

	task.UserID = userID
	if task.Status == "" {
		task.Status = "active"
	}
	if len(task.Subtasks) == 0 {
		task.Subtasks = json.RawMessage("[]")
	}
	task.DateCreated = time.Now()

	query := `INSERT INTO tasks (user_id, name, description, deadline, priority, status, project_id, subtasks, date_created) 
	          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`

	var deadline interface{} = nil
	if !task.Deadline.IsZero() {
		deadline = task.Deadline
	}

	err := database.DB.QueryRow(query, task.UserID, task.Name, task.Description, deadline, task.Priority, task.Status, task.ProjectID, []byte(task.Subtasks), task.DateCreated).Scan(&task.ID)
	if err != nil {
		http.Error(w, "Ошибка сохранения в БД", http.StatusInternalServerError)
		return
	}

	h.emit(userID, "created", "Создана задача «"+task.Name+"»")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(task)
}

// 2. ПОЛУЧЕНИЕ СПИСКА ЗАДАЧ
func (h *TaskHandler) GetTasks(w http.ResponseWriter, r *http.Request) {
	userIDStr, ok := r.Context().Value("userID").(string)
	if !ok {
		http.Error(w, "Неавторизованный доступ", http.StatusUnauthorized)
		return
	}
	userID, _ := strconv.Atoi(userIDStr)

	query := `SELECT id, user_id, name, description, deadline, priority, status, COALESCE(project_id, ''), COALESCE(subtasks, '[]'::jsonb), date_created 
	          FROM tasks WHERE user_id = $1 ORDER BY id DESC`

	rows, err := database.DB.Query(query, userID)
	if err != nil {
		http.Error(w, "Ошибка чтения БД", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	tasks := []models.Task{}
	for rows.Next() {
		var t models.Task
		var deadline sql.NullTime
		var subtasksBytes []byte
		if err := rows.Scan(&t.ID, &t.UserID, &t.Name, &t.Description, &deadline, &t.Priority, &t.Status, &t.ProjectID, &subtasksBytes, &t.DateCreated); err != nil {
			continue
		}
		if deadline.Valid {
			t.Deadline = deadline.Time
		}
		if len(subtasksBytes) > 0 {
			t.Subtasks = json.RawMessage(subtasksBytes)
		} else {
			t.Subtasks = json.RawMessage("[]")
		}
		tasks = append(tasks, t)
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(tasks)
}

// 3. РЕДАКТИРОВАНИЕ ЗАДАЧИ
func (h *TaskHandler) UpdateTask(w http.ResponseWriter, r *http.Request) {
	userIDStr, ok := r.Context().Value("userID").(string)
	if !ok {
		http.Error(w, "Неавторизованный доступ", http.StatusUnauthorized)
		return
	}
	userID, _ := strconv.Atoi(userIDStr)

	idStr := strings.TrimPrefix(r.URL.Path, "/tasks/")
	taskID, err := strconv.Atoi(idStr)
	if err != nil {
		http.Error(w, "Неверный ID задачи", http.StatusBadRequest)
		return
	}

	var task models.Task
	if err := json.NewDecoder(r.Body).Decode(&task); err != nil {
		http.Error(w, "Неверный формат данных", http.StatusBadRequest)
		return
	}

	if len(task.Subtasks) == 0 {
		task.Subtasks = json.RawMessage("[]")
	}

	query := `UPDATE tasks SET name=COALESCE(NULLIF($1, ''), name), description=$2, priority=COALESCE(NULLIF($3, ''), priority), deadline=COALESCE($4, deadline), project_id=COALESCE(NULLIF($5, ''), project_id), subtasks=$6, status=COALESCE(NULLIF($7, ''), status) 
	          WHERE id=$8 AND user_id=$9`

	var deadline interface{} = nil
	if !task.Deadline.IsZero() {
		deadline = task.Deadline
	}

	res, err := database.DB.Exec(query, task.Name, task.Description, task.Priority, deadline, task.ProjectID, []byte(task.Subtasks), task.Status, taskID, userID)
	if err != nil {
		http.Error(w, "Ошибка обновления", http.StatusInternalServerError)
		return
	}

	rowsAffected, _ := res.RowsAffected()
	if rowsAffected == 0 {
		http.Error(w, "Задача не найдена или нет прав", http.StatusNotFound)
		return
	}

	h.emit(userID, "updated", "Задача обновлена")
	json.NewEncoder(w).Encode(map[string]string{"message": "Задача обновлена"})
}

// 4. УДАЛЕНИЕ ЗАДАЧИ (Мягкое)
func (h *TaskHandler) DeleteTask(w http.ResponseWriter, r *http.Request) {
	userIDStr, ok := r.Context().Value("userID").(string)
	if !ok {
		http.Error(w, "Неавторизованный доступ", http.StatusUnauthorized)
		return
	}
	userID, _ := strconv.Atoi(userIDStr)

	idStr := strings.TrimPrefix(r.URL.Path, "/tasks/")

	query := `UPDATE tasks SET status='deleted' WHERE id=$1 AND user_id=$2`
	res, err := database.DB.Exec(query, idStr, userID)
	if err != nil {
		http.Error(w, "Ошибка удаления", http.StatusInternalServerError)
		return
	}

	rowsAffected, _ := res.RowsAffected()
	if rowsAffected == 0 {
		http.Error(w, "Задача не найдена", http.StatusNotFound)
		return
	}

	h.emit(userID, "deleted", "Задача перемещена в корзину")
	json.NewEncoder(w).Encode(map[string]string{"message": "Задача удалена"})
}

// 5. ВОССТАНОВЛЕНИЕ ЗАДАЧИ ИЗ КОРЗИНЫ
func (h *TaskHandler) RestoreTask(w http.ResponseWriter, r *http.Request) {
	userIDStr, ok := r.Context().Value("userID").(string)
	if !ok {
		http.Error(w, "Неавторизованный доступ", http.StatusUnauthorized)
		return
	}
	userID, _ := strconv.Atoi(userIDStr)

	pathParts := strings.Split(r.URL.Path, "/")
	if len(pathParts) < 4 {
		http.Error(w, "Неверный URL", http.StatusBadRequest)
		return
	}

	taskID, err := strconv.Atoi(pathParts[2])
	if err != nil {
		http.Error(w, "Неверный ID задачи", http.StatusBadRequest)
		return
	}

	query := `UPDATE tasks SET status='active' WHERE id=$1 AND user_id=$2 AND status='deleted'`
	res, err := database.DB.Exec(query, taskID, userID)
	if err != nil {
		http.Error(w, "Ошибка восстановления", http.StatusInternalServerError)
		return
	}

	rowsAffected, _ := res.RowsAffected()
	if rowsAffected == 0 {
		http.Error(w, "Задача не найдена в корзине", http.StatusNotFound)
		return
	}

	h.emit(userID, "restored", "Задача восстановлена")
	json.NewEncoder(w).Encode(map[string]string{"message": "Задача восстановлена"})
}

// 6. ОТМЕТИТЬ ЗАДАЧУ КАК ВЫПОЛНЕННУЮ (Спринт 2)
func (h *TaskHandler) CompleteTask(w http.ResponseWriter, r *http.Request) {
	userIDStr, ok := r.Context().Value("userID").(string)
	if !ok {
		http.Error(w, "Неавторизованный доступ", http.StatusUnauthorized)
		return
	}
	userID, _ := strconv.Atoi(userIDStr)

	pathParts := strings.Split(r.URL.Path, "/")
	if len(pathParts) < 4 {
		http.Error(w, "Неверный URL", http.StatusBadRequest)
		return
	}

	taskID, err := strconv.Atoi(pathParts[2])
	if err != nil {
		http.Error(w, "Неверный ID задачи", http.StatusBadRequest)
		return
	}

	query := `UPDATE tasks SET status='completed' WHERE id=$1 AND user_id=$2`
	res, err := database.DB.Exec(query, taskID, userID)
	if err != nil {
		http.Error(w, "Ошибка обновления", http.StatusInternalServerError)
		return
	}

	rowsAffected, _ := res.RowsAffected()
	if rowsAffected == 0 {
		http.Error(w, "Задача не найдена", http.StatusNotFound)
		return
	}

	h.emit(userID, "completed", "Задача выполнена")
	json.NewEncoder(w).Encode(map[string]string{"message": "Задача выполнена"})
}

// 7. ОЧИСТКА КОРЗИНЫ (Полное удаление всех задач со статусом deleted)
func (h *TaskHandler) EmptyTrash(w http.ResponseWriter, r *http.Request) {
	userIDStr, ok := r.Context().Value("userID").(string)
	if !ok {
		http.Error(w, "Неавторизованный доступ", http.StatusUnauthorized)
		return
	}
	userID, _ := strconv.Atoi(userIDStr)
	projectID := r.URL.Query().Get("project_id")

	var err error
	if projectID != "" {
		_, err = database.DB.Exec(`DELETE FROM tasks WHERE user_id=$1 AND status='deleted' AND project_id=$2`, userID, projectID)
	} else {
		_, err = database.DB.Exec(`DELETE FROM tasks WHERE user_id=$1 AND status='deleted'`, userID)
	}
	if err != nil {
		http.Error(w, "Ошибка очистки корзины", http.StatusInternalServerError)
		return
	}

	h.emit(userID, "trash_emptied", "Корзина очищена")
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"message": "Корзина очищена"})
}
