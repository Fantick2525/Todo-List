package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/Fantick2525/Todo-List/backend/internal/database"
	"github.com/Fantick2525/Todo-List/backend/internal/models"
	"github.com/Fantick2525/Todo-List/backend/internal/ws"
)

type ProjectHandler struct {
	Hub *ws.Hub
}

func (h *ProjectHandler) emit(userID int, action, message string) {
	if h.Hub != nil {
		h.Hub.Broadcast(userID, ws.Event{
			Type:    "projects_updated",
			Action:  action,
			Message: message,
		})
	}
}

// 1. СПИСОК ПРОЕКТОВ ПОЛЬЗОВАТЕЛЯ
func (h *ProjectHandler) GetProjects(w http.ResponseWriter, r *http.Request) {
	userIDStr, ok := r.Context().Value("userID").(string)
	if !ok {
		http.Error(w, "Неавторизованный доступ", http.StatusUnauthorized)
		return
	}
	userID, _ := strconv.Atoi(userIDStr)

	rows, err := database.DB.Query(
		`SELECT id, user_id, name, date_created FROM projects WHERE user_id = $1 ORDER BY date_created ASC`,
		userID,
	)
	if err != nil {
		http.Error(w, "Ошибка чтения проектов", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	projects := []models.Project{}
	for rows.Next() {
		var p models.Project
		if err := rows.Scan(&p.ID, &p.UserID, &p.Name, &p.DateCreated); err != nil {
			continue
		}
		projects = append(projects, p)
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(projects)
}

// 2. СОЗДАНИЕ ПРОЕКТА
func (h *ProjectHandler) CreateProject(w http.ResponseWriter, r *http.Request) {
	userIDStr, ok := r.Context().Value("userID").(string)
	if !ok {
		http.Error(w, "Неавторизованный доступ", http.StatusUnauthorized)
		return
	}
	userID, _ := strconv.Atoi(userIDStr)

	var req struct {
		Name string `json:"name"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Неверный формат данных", http.StatusBadRequest)
		return
	}
	name := strings.TrimSpace(req.Name)
	if name == "" {
		http.Error(w, "Название проекта не может быть пустым", http.StatusBadRequest)
		return
	}

	proj := models.Project{
		ID:          fmt.Sprintf("proj_%d", time.Now().UnixNano()),
		UserID:      userID,
		Name:        name,
		DateCreated: time.Now(),
	}

	_, err := database.DB.Exec(
		`INSERT INTO projects (id, user_id, name, date_created) VALUES ($1, $2, $3, $4)`,
		proj.ID, proj.UserID, proj.Name, proj.DateCreated,
	)
	if err != nil {
		http.Error(w, "Ошибка создания проекта", http.StatusInternalServerError)
		return
	}

	h.emit(userID, "created", "Создан проект «"+proj.Name+"»")
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(proj)
}

// 3. ПЕРЕИМЕНОВАНИЕ ПРОЕКТА
func (h *ProjectHandler) UpdateProject(w http.ResponseWriter, r *http.Request) {
	userIDStr, ok := r.Context().Value("userID").(string)
	if !ok {
		http.Error(w, "Неавторизованный доступ", http.StatusUnauthorized)
		return
	}
	userID, _ := strconv.Atoi(userIDStr)
	projectID := strings.TrimPrefix(r.URL.Path, "/projects/")

	var req struct {
		Name string `json:"name"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Неверный формат данных", http.StatusBadRequest)
		return
	}
	name := strings.TrimSpace(req.Name)
	if name == "" {
		http.Error(w, "Название проекта не может быть пустым", http.StatusBadRequest)
		return
	}

	res, err := database.DB.Exec(
		`UPDATE projects SET name=$1 WHERE id=$2 AND user_id=$3`,
		name, projectID, userID,
	)
	if err != nil {
		http.Error(w, "Ошибка обновления проекта", http.StatusInternalServerError)
		return
	}

	affected, _ := res.RowsAffected()
	if affected == 0 {
		http.Error(w, "Проект не найден", http.StatusNotFound)
		return
	}

	h.emit(userID, "updated", "Проект переименован в «"+name+"»")
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"id": projectID, "name": name})
}

// 4. УДАЛЕНИЕ ПРОЕКТА
func (h *ProjectHandler) DeleteProject(w http.ResponseWriter, r *http.Request) {
	userIDStr, ok := r.Context().Value("userID").(string)
	if !ok {
		http.Error(w, "Неавторизованный доступ", http.StatusUnauthorized)
		return
	}
	userID, _ := strconv.Atoi(userIDStr)
	projectID := strings.TrimPrefix(r.URL.Path, "/projects/")

	res, err := database.DB.Exec(
		`DELETE FROM projects WHERE id=$1 AND user_id=$2`,
		projectID, userID,
	)
	if err != nil {
		http.Error(w, "Ошибка удаления проекта", http.StatusInternalServerError)
		return
	}

	affected, _ := res.RowsAffected()
	if affected == 0 {
		http.Error(w, "Проект не найден", http.StatusNotFound)
		return
	}

	h.emit(userID, "deleted", "Проект удалён")
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"message": "Проект удалён"})
}
