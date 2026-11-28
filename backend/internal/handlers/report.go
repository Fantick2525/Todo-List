package handlers

import (
	"encoding/json"
	"net/http"
	"strconv"

	"github.com/Fantick2525/Todo-List/backend/internal/database"
)

type ReportHandler struct{}

// Структура для ответа
type ReportData struct {
	TotalTasks     int `json:"total_tasks"`
	ActiveTasks    int `json:"active_tasks"`
	CompletedTasks int `json:"completed_tasks"`
	OverdueTasks   int `json:"overdue_tasks"`
}

// ГЕНЕРАЦИЯ ОТЧЕТА (Возвращает JSON со статистикой)
func (h *ReportHandler) GenerateReport(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Метод не разрешен", http.StatusMethodNotAllowed)
		return
	}

	// Получаем ID пользователя из контекста (Middleware)
	userIDStr := r.Context().Value("userID").(string)
	userID, _ := strconv.Atoi(userIDStr)

	var report ReportData

	// 1. Считаем общее количество задач (кроме удаленных)
	database.DB.QueryRow("SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND status != 'deleted'", userID).Scan(&report.TotalTasks)

	// 2. Считаем активные (в процессе)
	database.DB.QueryRow("SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND status = 'active'", userID).Scan(&report.ActiveTasks)

	// 3. Считаем выполненные (если у вас есть статус 'completed', если нет - можно использовать 'done')
	database.DB.QueryRow("SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND status = 'completed'", userID).Scan(&report.CompletedTasks)

	// 4. Считаем просроченные (дедлайн прошел, а задача не выполнена)
	database.DB.QueryRow("SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND deadline < NOW() AND status = 'active'", userID).Scan(&report.OverdueTasks)

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(report)
}
