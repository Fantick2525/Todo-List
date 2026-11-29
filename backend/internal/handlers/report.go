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
	var highCnt, mediumCnt, lowCnt int
	database.DB.QueryRow("SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND status != 'deleted'"+periodFilter, args...).Scan(&total)
	database.DB.QueryRow("SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND status = 'completed'"+periodFilter, args...).Scan(&completed)
	database.DB.QueryRow("SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND status = 'active'"+periodFilter, args...).Scan(&active)
	database.DB.QueryRow("SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND status = 'active' AND deadline IS NOT NULL AND deadline < NOW()"+periodFilter, args...).Scan(&overdue)
	database.DB.QueryRow("SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND priority = 'high' AND status != 'deleted'"+periodFilter, args...).Scan(&highCnt)
	database.DB.QueryRow("SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND priority = 'medium' AND status != 'deleted'"+periodFilter, args...).Scan(&mediumCnt)
	database.DB.QueryRow("SELECT COUNT(*) FROM tasks WHERE user_id=$1 AND priority = 'low' AND status != 'deleted'"+periodFilter, args...).Scan(&lowCnt)

	progressPct := 0
	if total > 0 {
		progressPct = (completed * 100) / total
	}
	inWork := active - overdue
	if inWork < 0 {
		inWork = 0
	}

	pdf := fpdf.New("P", "mm", "A4", "")
	pdf.AddUTF8FontFromBytes("DejaVu", "", assets.DejaVuSans)
	pdf.AddPage()

	// Верхний баннер
	pdf.SetFillColor(23, 55, 120)
	pdf.Rect(10, 10, 190, 26, "F")
	pdf.SetXY(16, 14)
	pdf.SetFont("DejaVu", "", 17)
	pdf.SetTextColor(255, 255, 255)
	pdf.CellFormat(178, 9, "TaskBoard — Аналитический отчёт", "", 1, "L", false, 0, "")

	periodLabel := "За весь период"
	if startStr != "" || endStr != "" {
		s := startStr
		e := endStr
		if s == "" {
			s = "начала"
		}
		if e == "" {
			e = "текущей даты"
		}
		periodLabel = fmt.Sprintf("Период: %s — %s", s, e)
	}
	pdf.SetX(16)
	pdf.SetFont("DejaVu", "", 9.5)
	pdf.SetTextColor(203, 213, 225)
	pdf.CellFormat(178, 6, fmt.Sprintf("%s  |  Сформирован: %s", periodLabel, time.Now().Format("02.01.2006 15:04")), "", 1, "L", false, 0, "")

	// 4 цветные карточки KPI
	yCards := 42.0
	cardW := 44.5
	gap := 4.0
	kpiCards := []struct {
		label string
		val   string
		r, g, b int
	}{
		{"Всего задач", strconv.Itoa(total), 29, 91, 216},
		{"Выполнено", fmt.Sprintf("%d (%d%%)", completed, progressPct), 22, 163, 74},
		{"В работе", strconv.Itoa(inWork), 37, 99, 235},
		{"Просрочено", strconv.Itoa(overdue), 220, 38, 38},
	}
	for i, c := range kpiCards {
		x := 10.0 + float64(i)*(cardW+gap)
		pdf.SetFillColor(248, 250, 252)
		pdf.SetDrawColor(226, 232, 240)
		pdf.Rect(x, yCards, cardW, 20, "DF")
		pdf.SetFillColor(c.r, c.g, c.b)
		pdf.Rect(x, yCards, cardW, 2.2, "F")

		pdf.SetXY(x+3, yCards+4.5)
		pdf.SetFont("DejaVu", "", 8.5)
		pdf.SetTextColor(100, 116, 139)
		pdf.CellFormat(cardW-6, 4.5, c.label, "", 1, "L", false, 0, "")

		pdf.SetX(x + 3)
		pdf.SetFont("DejaVu", "", 13)
		pdf.SetTextColor(c.r, c.g, c.b)
		pdf.CellFormat(cardW-6, 8, c.val, "", 0, "L", false, 0, "")
	}

	// График 1: Шкала распределения по статусам (векторная полоса)
	yStatus := 68.0
	pdf.SetXY(10, yStatus)
	pdf.SetFont("DejaVu", "", 11)
	pdf.SetTextColor(15, 23, 42)
	pdf.CellFormat(190, 6, "Распределение задач по статусам", "", 1, "L", false, 0, "")

	barX, barY, barW, barH := 10.0, yStatus+7.5, 190.0, 6.5
	pdf.SetFillColor(241, 245, 249)
	pdf.Rect(barX, barY, barW, barH, "F")
	if total > 0 {
		wDone := barW * float64(completed) / float64(total)
		wWork := barW * float64(inWork) / float64(total)
		wOver := barW - wDone - wWork
		if wDone > 0 {
			pdf.SetFillColor(34, 197, 94)
			pdf.Rect(barX, barY, wDone, barH, "F")
		}
		if wWork > 0 {
			pdf.SetFillColor(29, 91, 216)
			pdf.Rect(barX+wDone, barY, wWork, barH, "F")
		}
		if wOver > 0 && overdue > 0 {
			pdf.SetFillColor(239, 68, 68)
			pdf.Rect(barX+wDone+wWork, barY, wOver, barH, "F")
		}
	}
	pdf.SetXY(10, barY+8.5)
	pdf.SetFont("DejaVu", "", 8.5)
	pdf.SetTextColor(71, 85, 105)
	pdf.CellFormat(190, 5, fmt.Sprintf("Выполнено: %d   |   В работе: %d   |   Просрочено: %d", completed, inWork, overdue), "", 1, "L", false, 0, "")

	// График 2: Столбчатая диаграмма по приоритетам
	yPrio := barY + 17.0
	pdf.SetXY(10, yPrio)
	pdf.SetFont("DejaVu", "", 11)
	pdf.SetTextColor(15, 23, 42)
	pdf.CellFormat(190, 6, "Нагрузка по приоритетам", "", 1, "L", false, 0, "")

	maxPrio := highCnt
	if mediumCnt > maxPrio {
		maxPrio = mediumCnt
	}
	if lowCnt > maxPrio {
		maxPrio = lowCnt
	}
	if maxPrio == 0 {
		maxPrio = 1
	}

	prios := []struct {
		name string
		cnt  int
		r, g, b int
	}{
		{"Высокий", highCnt, 239, 68, 68},
		{"Средний", mediumCnt, 249, 115, 22},
		{"Низкий", lowCnt, 59, 130, 246},
	}
	yRow := yPrio + 7.5
	for _, p := range prios {
		pdf.SetXY(10, yRow)
		pdf.SetFont("DejaVu", "", 9)
		pdf.SetTextColor(51, 65, 85)
		pdf.CellFormat(26, 6, p.name, "", 0, "L", false, 0, "")

		pdf.SetFillColor(241, 245, 249)
		pdf.Rect(38, yRow+1, 135, 4.2, "F")
		if p.cnt > 0 {
			w := 135.0 * float64(p.cnt) / float64(maxPrio)
			pdf.SetFillColor(p.r, p.g, p.b)
			pdf.Rect(38, yRow+1, w, 4.2, "F")
		}

		pdf.SetXY(176, yRow)
		pdf.SetFont("DejaVu", "", 9)
		pdf.SetTextColor(15, 23, 42)
		pdf.CellFormat(24, 6, fmt.Sprintf("%d шт.", p.cnt), "", 1, "R", false, 0, "")
		yRow += 7.5
	}

	// Блок аналитики и рекомендаций
	yAdvice := yRow + 3.0
	adviceLines := []string{}
	if total == 0 {
		adviceLines = append(adviceLines, "• За выбранный период задач пока нет. Создайте проект и добавьте первые цели на доску.")
	} else {
		adviceLines = append(adviceLines, fmt.Sprintf("• Итоговый уровень выполнения составляет %d%% (%d из %d задач).", progressPct, completed, total))
		if overdue > 0 {
			adviceLines = append(adviceLines, fmt.Sprintf("• Внимание: просрочено задач — %d. Рекомендуется закрыть их или перенести сроки.", overdue))
		} else {
			adviceLines = append(adviceLines, "• Просроченных задач нет — график дедлайнов соблюдается стабильно.")
		}
		if highCnt > 0 {
			adviceLines = append(adviceLines, fmt.Sprintf("• Высокий приоритет имеют %d задач(и). Делите крупные задачи на подзадачи для контроля прогресса.", highCnt))
		} else {
			adviceLines = append(adviceLines, "• Задачи с высоким приоритетом отсутствуют. Вы можете сбалансировать нагрузку по оставшимся планам.")
		}
	}

	boxH := 10.0 + float64(len(adviceLines))*5.5
	pdf.SetFillColor(239, 246, 255)
	pdf.SetDrawColor(191, 219, 254)
	pdf.Rect(10, yAdvice, 190, boxH, "DF")
	pdf.SetXY(14, yAdvice+3)
	pdf.SetFont("DejaVu", "", 10)
	pdf.SetTextColor(23, 55, 120)
	pdf.CellFormat(182, 5.5, "Аналитическая сводка и рекомендации", "", 1, "L", false, 0, "")
	pdf.SetFont("DejaVu", "", 8.5)
	pdf.SetTextColor(51, 65, 85)
	for _, line := range adviceLines {
		pdf.SetX(14)
		pdf.CellFormat(182, 5.2, line, "", 1, "L", false, 0, "")
	}

	pdf.SetY(yAdvice + boxH + 6)

	// Шапка таблицы задач
	pdf.SetFillColor(29, 91, 216)
	pdf.SetTextColor(255, 255, 255)
	pdf.SetFont("DejaVu", "", 9.5)
	pdf.CellFormat(15, 9, "ID", "1", 0, "C", true, 0, "")
	pdf.CellFormat(85, 9, "Название задачи", "1", 0, "L", true, 0, "")
	pdf.CellFormat(30, 9, "Статус", "1", 0, "C", true, 0, "")
	pdf.CellFormat(28, 9, "Приоритет", "1", 0, "C", true, 0, "")
	pdf.CellFormat(32, 9, "Дедлайн", "1", 1, "C", true, 0, "")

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

	statusLabel := map[string]string{"active": "В работе", "completed": "Выполнена"}
	prioLabel := map[string]string{"high": "Высокий", "medium": "Средний", "low": "Низкий"}

	pdf.SetTextColor(30, 41, 59)
	pdf.SetFont("DejaVu", "", 9)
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

		sText := statusLabel[status]
		if sText == "" {
			sText = status
		}
		pText := prioLabel[priority]
		if pText == "" {
			pText = priority
		}

		fill := rowIdx%2 == 1
		if fill {
			pdf.SetFillColor(248, 250, 252)
		} else {
			pdf.SetFillColor(255, 255, 255)
		}

		pdf.CellFormat(15, 8.5, strconv.Itoa(id), "1", 0, "C", fill, 0, "")
		pdf.CellFormat(85, 8.5, name, "1", 0, "L", fill, 0, "")
		pdf.CellFormat(30, 8.5, sText, "1", 0, "C", fill, 0, "")
		pdf.CellFormat(28, 8.5, pText, "1", 0, "C", fill, 0, "")
		pdf.CellFormat(32, 8.5, deadlineStr, "1", 1, "C", fill, 0, "")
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