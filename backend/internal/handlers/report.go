package handlers

import (
	"bytes"
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"strconv"
	"time"

	"github.com/Fantick2525/Todo-List/backend/internal/assets"
	"github.com/Fantick2525/Todo-List/backend/internal/database"
	"github.com/go-pdf/fpdf"
)

type ReportHandler struct{}

type ReportResponse struct {
	TotalTasks     int `json:"total_tasks"`
	CompletedTasks int `json:"completed_tasks"`
	ActiveTasks    int `json:"active_tasks"`
	OverdueTasks   int `json:"overdue_tasks"`
	HighPriority   int `json:"high_priority"`
}

func buildPeriodFilter(startStr, endStr string, startArgIdx int) (string, []interface{}) {
	filter := ""
	args := []interface{}{}
	idx := startArgIdx

	if startStr != "" {
		if _, err := time.Parse("2006-01-02", startStr); err == nil {
			filter += fmt.Sprintf(" AND COALESCE(deadline, date_created) >= $%d::date", idx)
			args = append(args, startStr)
			idx++
		}
	}
	if endStr != "" {
		if _, err := time.Parse("2006-01-02", endStr); err == nil {
			filter += fmt.Sprintf(" AND COALESCE(deadline, date_created) < ($%d::date + INTERVAL '1 day')", idx)
			args = append(args, endStr)
			idx++
		}
	}
	return filter, args
}

func (h *ReportHandler) GetReport(w http.ResponseWriter, r *http.Request) {
	userIDStr, ok := r.Context().Value("userID").(string)
	if !ok {
		http.Error(w, "Неавторизованный доступ", http.StatusUnauthorized)
		return
	}
	userID, _ := strconv.Atoi(userIDStr)

	startStr := r.URL.Query().Get("start")
	endStr := r.URL.Query().Get("end")
	periodFilter, periodArgs := buildPeriodFilter(startStr, endStr, 2)
	args := append([]interface{}{userID}, periodArgs...)

	report := ReportResponse{}

	// Всего задач за период
	database.DB.QueryRow("SELECT COUNT(*) FROM tasks WHERE user_id = $1 AND status != 'deleted'"+periodFilter, args...).Scan(&report.TotalTasks)

	// Выполненные за период
	database.DB.QueryRow("SELECT COUNT(*) FROM tasks WHERE user_id = $1 AND status = 'completed'"+periodFilter, args...).Scan(&report.CompletedTasks)

	// Активные за период
	database.DB.QueryRow("SELECT COUNT(*) FROM tasks WHERE user_id = $1 AND status = 'active'"+periodFilter, args...).Scan(&report.ActiveTasks)

	// Просроченные за период
	queryOverdue := `SELECT COUNT(*) FROM tasks WHERE user_id = $1 AND status = 'active' AND deadline IS NOT NULL AND deadline < NOW()` + periodFilter
	database.DB.QueryRow(queryOverdue, args...).Scan(&report.OverdueTasks)

	// Высокий приоритет за период
	database.DB.QueryRow("SELECT COUNT(*) FROM tasks WHERE user_id = $1 AND priority = 'high' AND status != 'deleted'"+periodFilter, args...).Scan(&report.HighPriority)

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(report)
}

// DownloadReportPDF формирует оформленный PDF-отчет по задачам пользователя
func (h *ReportHandler) DownloadReportPDF(w http.ResponseWriter, r *http.Request) {
	userIDStr, ok := r.Context().Value("userID").(string)
	if !ok {
		http.Error(w, "Неавторизованный доступ", http.StatusUnauthorized)
		return
	}
	userID, _ := strconv.Atoi(userIDStr)

	startStr := r.URL.Query().Get("start")
	endStr := r.URL.Query().Get("end")
	periodFilter, periodArgs := buildPeriodFilter(startStr, endStr, 2)
	args := append([]interface{}{userID}, periodArgs...)

	var total, completed, active, overdue int
	database.DB.QueryRow("SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND status != 'deleted'"+periodFilter, args...).Scan(&total)
	database.DB.QueryRow("SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND status = 'completed'"+periodFilter, args...).Scan(&completed)
	database.DB.QueryRow("SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND status = 'active'"+periodFilter, args...).Scan(&active)
	database.DB.QueryRow("SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND status = 'active' AND deadline IS NOT NULL AND deadline < NOW()"+periodFilter, args...).Scan(&overdue)

	pdf := fpdf.New("P", "mm", "A4", "")
	pdf.AddUTF8FontFromBytes("DejaVu", "", assets.DejaVuSans)
	pdf.AddPage()

	// Заголовок отчета
	pdf.SetFont("DejaVu", "", 18)
	pdf.SetTextColor(23, 55, 120)
	pdf.CellFormat(190, 12, "Отчет по задачам TaskBoard", "", 1, "L", false, 0, "")

	pdf.SetFont("DejaVu", "", 10)
	pdf.SetTextColor(100, 116, 139)
	pdf.CellFormat(190, 7, fmt.Sprintf("Сформирован: %s", time.Now().Format("02.01.2006 15:04")), "", 1, "L", false, 0, "")
	pdf.Ln(4)

	// Сводная статистика
	pdf.SetFillColor(239, 246, 255)
	pdf.SetTextColor(30, 41, 59)
	pdf.SetFont("DejaVu", "", 11)
	pdf.CellFormat(47.5, 10, fmt.Sprintf("Всего: %d", total), "1", 0, "C", true, 0, "")
	pdf.CellFormat(47.5, 10, fmt.Sprintf("Выполнено: %d", completed), "1", 0, "C", true, 0, "")
	pdf.CellFormat(47.5, 10, fmt.Sprintf("Активные: %d", active), "1", 0, "C", true, 0, "")
	pdf.CellFormat(47.5, 10, fmt.Sprintf("Просрочены: %d", overdue), "1", 1, "C", true, 0, "")
	pdf.Ln(6)

	// Шапка таблицы задач
	pdf.SetFillColor(29, 91, 216)
	pdf.SetTextColor(255, 255, 255)
	pdf.SetFont("DejaVu", "", 10)
	pdf.CellFormat(15, 10, "ID", "1", 0, "C", true, 0, "")
	pdf.CellFormat(85, 10, "Название задачи", "1", 0, "L", true, 0, "")
	pdf.CellFormat(30, 10, "Статус", "1", 0, "C", true, 0, "")
	pdf.CellFormat(28, 10, "Приоритет", "1", 0, "C", true, 0, "")
	pdf.CellFormat(32, 10, "Дедлайн", "1", 1, "C", true, 0, "")

	rows, err := database.DB.Query(
		"SELECT id, name, status, priority, deadline FROM tasks WHERE user_id=$1 AND status != 'deleted'"+periodFilter+" ORDER BY id DESC",
		args...,
	)
	if err != nil {
		log.Println("Ошибка БД при генерации PDF:", err)
		http.Error(w, "Ошибка получения данных", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	pdf.SetTextColor(30, 41, 59)
	rowIdx := 0
	for rows.Next() {
		var id int
		var name, status, priority string
		var deadline sql.NullTime
		if err := rows.Scan(&id, &name, &status, &priority, &deadline); err != nil {
			continue
		}

		deadlineStr := "Без срока"
		if deadline.Valid {
			deadlineStr = deadline.Time.Format("02.01.2006")
		}

		fill := rowIdx%2 == 1
		if fill {
			pdf.SetFillColor(248, 250, 252)
		} else {
			pdf.SetFillColor(255, 255, 255)
		}

		pdf.CellFormat(15, 9, strconv.Itoa(id), "1", 0, "C", fill, 0, "")
		pdf.CellFormat(85, 9, name, "1", 0, "L", fill, 0, "")
		pdf.CellFormat(30, 9, status, "1", 0, "C", fill, 0, "")
		pdf.CellFormat(28, 9, priority, "1", 0, "C", fill, 0, "")
		pdf.CellFormat(32, 9, deadlineStr, "1", 1, "C", fill, 0, "")
		rowIdx++
	}

	var buf bytes.Buffer
	if err := pdf.Output(&buf); err != nil {
		log.Println("Ошибка fpdf при генерации PDF:", err)
		http.Error(w, "Внутренняя ошибка генерации PDF", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/pdf")
	w.Header().Set("Content-Disposition", "attachment; filename=report.pdf")
	w.Write(buf.Bytes())
}