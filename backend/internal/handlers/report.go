package handlers

import (
	"encoding/json"
	"net/http"
	"strconv"

	"github.com/Fantick2525/Todo-List/backend/internal/database"
)

type ReportHandler struct{}

type ReportResponse struct {
	TotalTasks     int `json:"total_tasks"`
	CompletedTasks int `json:"completed_tasks"`
	ActiveTasks    int `json:"active_tasks"`
	OverdueTasks   int `json:"overdue_tasks"`
	HighPriority   int `json:"high_priority"`
}

func (h *ReportHandler) GetReport(w http.ResponseWriter, r *http.Request) {
	userIDStr, ok := r.Context().Value("userID").(string)
	if !ok {
		http.Error(w, "Неавторизованный доступ", http.StatusUnauthorized)
		return
	}
	userID, _ := strconv.Atoi(userIDStr)

	report := ReportResponse{}

	// Всего задач (не удаленных)
	database.DB.QueryRow("SELECT COUNT(*) FROM tasks WHERE user_id = $1 AND status != 'deleted'", userID).Scan(&report.TotalTasks)

	// Выполненные задачи
	database.DB.QueryRow("SELECT COUNT(*) FROM tasks WHERE user_id = $1 AND status = 'completed'", userID).Scan(&report.CompletedTasks)

	// Активные задачи
	database.DB.QueryRow("SELECT COUNT(*) FROM tasks WHERE user_id = $1 AND status = 'active'", userID).Scan(&report.ActiveTasks)

	// Просроченные задачи (дедлайн прошел, а задача активна)
	queryOverdue := `SELECT COUNT(*) FROM tasks 
	                 WHERE user_id = $1 AND status = 'active' 
	                 AND deadline IS NOT NULL AND deadline < NOW()`
	database.DB.QueryRow(queryOverdue, userID).Scan(&report.OverdueTasks)

	// Задачи с высоким приоритетом
	database.DB.QueryRow("SELECT COUNT(*) FROM tasks WHERE user_id = $1 AND priority = 'high' AND status != 'deleted'", userID).Scan(&report.HighPriority)

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(report)
}
