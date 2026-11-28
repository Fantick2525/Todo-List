package handlers

import (
	"bytes"
	"encoding/json"
	"log"
	"net/http"
	"strconv"
	"time"

	"github.com/Fantick2525/Todo-List/backend/internal/assets"
	"github.com/Fantick2525/Todo-List/backend/internal/database"
	"github.com/go-pdf/fpdf"
)

type ReportHandler struct{}

type ReportData struct {
	TotalTasks     int `json:"total_tasks"`
	ActiveTasks    int `json:"active_tasks"`
	CompletedTasks int `json:"completed_tasks"`
	OverdueTasks   int `json:"overdue_tasks"`
}

func (h *ReportHandler) GenerateReport(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Метод не разрешен", http.StatusMethodNotAllowed)
		return
	}

	userIDStr := r.Context().Value("userID").(string)
	userID, _ := strconv.Atoi(userIDStr)

	var report ReportData
	database.DB.QueryRow("SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND status != 'deleted'", userID).Scan(&report.TotalTasks)
	database.DB.QueryRow("SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND status = 'active'", userID).Scan(&report.ActiveTasks)
	database.DB.QueryRow("SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND status = 'completed'", userID).Scan(&report.CompletedTasks)
	database.DB.QueryRow("SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND deadline < NOW() AND status = 'active'", userID).Scan(&report.OverdueTasks)

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(report)
}

func (h *ReportHandler) DownloadReportPDF(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Метод не разрешен", http.StatusMethodNotAllowed)
		return
	}

	userIDStr := r.Context().Value("userID").(string)
	userID, _ := strconv.Atoi(userIDStr)

	pdf := fpdf.New("P", "mm", "A4", "")

	pdf.AddUTF8FontFromBytes("DejaVu", "", assets.DejaVuSans)

	pdf.AddPage()

	pdf.SetFont("DejaVu", "", 16)
	pdf.Cell(190, 10, "Отчет по задачам (Lean Todo List)")
	pdf.Ln(15)

	pdf.SetFont("DejaVu", "", 14)
	pdf.Cell(190, 10, "Дата формирования: "+time.Now().Format("02.01.2006 15:04"))
	pdf.Ln(15)

	pdf.SetFont("DejaVu", "", 14)
	pdf.CellFormat(15, 12, "ID", "1", 0, "C", false, 0, "")
	pdf.CellFormat(70, 12, "Название", "1", 0, "C", false, 0, "")
	pdf.CellFormat(30, 12, "Статус", "1", 0, "C", false, 0, "")
	pdf.CellFormat(35, 12, "Приоритет", "1", 0, "C", false, 0, "")
	pdf.CellFormat(40, 12, "Дедлайн", "1", 1, "C", false, 0, "")

	rows, err := database.DB.Query("SELECT id, name, status, priority, deadline FROM tasks WHERE user_id=$1 AND status != 'deleted'", userID)
	if err != nil {
		log.Println("Ошибка БД при генерации PDF:", err)
		http.Error(w, "Ошибка получения данных", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	pdf.SetFont("DejaVu", "", 14)
	for rows.Next() {
		var id int
		var name, status, priority string
		var deadline interface{}

		rows.Scan(&id, &name, &status, &priority, &deadline)

		deadlineStr := "Нет"
		if deadline != nil {
			if t, ok := deadline.(time.Time); ok {
				deadlineStr = t.Format("02.01.2006")
			}
		}

		pdf.CellFormat(15, 12, strconv.Itoa(id), "1", 0, "C", false, 0, "")
		pdf.CellFormat(70, 12, name, "1", 0, "L", false, 0, "")
		pdf.CellFormat(30, 12, status, "1", 0, "C", false, 0, "")
		pdf.CellFormat(35, 12, priority, "1", 0, "C", false, 0, "")
		pdf.CellFormat(40, 12, deadlineStr, "1", 1, "C", false, 0, "")
	}

	var buf bytes.Buffer
	if err := pdf.Output(&buf); err != nil {
		log.Println("ОШИБКА fpdf при генерации:", err)
		http.Error(w, "Внутренняя ошибка генерации PDF", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/pdf")
	w.Header().Set("Content-Disposition", "attachment; filename=report.pdf")
	w.Write(buf.Bytes())
}
