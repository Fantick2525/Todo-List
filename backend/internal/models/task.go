package models

import (
	"encoding/json"
	"time"
)

type Priority string

const (
	PriorityLow    Priority = "low"
	PriorityMedium Priority = "medium"
	PriorityHigh   Priority = "high"
)

type Task struct {
	ID          int       `json:"id"`
	UserID      int       `json:"user_id"`
	Name        string    `json:"name"`
	Description string    `json:"description"`
	Deadline    time.Time `json:"deadline"`
	Priority    Priority        `json:"priority"`
	Status      string          `json:"status"`
	ProjectID   string          `json:"project_id"`
	Subtasks    json.RawMessage `json:"subtasks"`
	DateCreated time.Time       `json:"date_created"`
}
