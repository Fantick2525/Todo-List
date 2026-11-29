package models

import "time"

type Project struct {
	ID          string    `json:"id"`
	UserID      int       `json:"user_id"`
	Name        string    `json:"name"`
	DateCreated time.Time `json:"date_created"`
}
