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

// ГЕНЕРАЦИЯ ОТЧЕТА (JSON)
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

// СКАЧИВАНИЕ ОТЧЕТА (PDF)
func (h *ReportHandler) DownloadReportPDF(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Метод не разрешен", http.StatusMethodNotAllowed)
		return
	}

	userIDStr := r.Context().Value("userID").(string)
	userID, _ := strconv.Atoi(userIDStr)

	// Создаем новый PDF документ
	pdf := fpdf.New("P", "mm", "A4", "")

	// Подключаем шрифт напрямую из памяти (благодаря embed)
	pdf.AddUTF8FontFromBytes("DejaVu", "", assets.DejaVuSans)

	pdf.AddPage()
	pdf.SetFont("DejaVu", "", 16)

	// Заголовок
	pdf.Cell(190, 10, "Отчет по задачам (Lean Todo List)")
	pdf.Ln(15)

	// Дата генерации
	pdf.SetFont("DejaVu", "", 12)
	pdf.Cell(190, 10, "Дата формирования: "+time.Now().Format("02.01.2006 15:04"))
	pdf.Ln(15)

	// Заголовки таблицы
	pdf.SetFont("DejaVu", "B", 12)
	pdf.CellFormat(15, 10, "ID", "1", 0, "C", false, 0, "")
	pdf.CellFormat(80, 10, "Название", "1", 0, "C", false, 0, "")
	pdf.CellFormat(30, 10, "Статус", "1", 0, "C", false, 0, "")
	pdf.CellFormat(30, 10, "Приоритет", "1", 0, "C", false, 0, "")
	pdf.CellFormat(35, 10, "Дедлайн", "1", 1, "C", false, 0, "")

	// Получаем задачи из БД
	rows, err := database.DB.Query("SELECT id, name, status, priority, deadline FROM tasks WHERE user_id=$1 AND status != 'deleted'", userID)
	if err != nil {
		log.Println("Ошибка БД при генерации PDF:", err)
		http.Error(w, "Ошибка получения данных", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	pdf.SetFont("DejaVu", "", 10)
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

		pdf.CellFormat(15, 10, strconv.Itoa(id), "1", 0, "C", false, 0, "")
		pdf.CellFormat(80, 10, name, "1", 0, "L", false, 0, "")
		pdf.CellFormat(30, 10, status, "1", 0, "C", false, 0, "")
		pdf.CellFormat(30, 10, priority, "1", 0, "C", false, 0, "")
		pdf.CellFormat(35, 10, deadlineStr, "1", 1, "C", false, 0, "")
	}

	// Сначала генерируем PDF в буфер (в оперативную память)
	var buf bytes.Buffer
	if err := pdf.Output(&buf); err != nil {
		log.Println("ОШИБКА fpdf при генерации:", err)
		http.Error(w, "Внутренняя ошибка генерации PDF", http.StatusInternalServerError)
		return
	}

	// Если всё прошло успешно, отдаем готовый файл
	w.Header().Set("Content-Type", "application/pdf")
	w.Header().Set("Content-Disposition", "attachment; filename=report.pdf")
	w.Write(buf.Bytes())
}
