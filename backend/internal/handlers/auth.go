package handlers

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/Fantick2525/Todo-List/backend/internal/database"
	"github.com/Fantick2525/Todo-List/backend/internal/utils"
	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
)

type AuthHandler struct {
	JwtKey []byte
}

func (h *AuthHandler) Register(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Login    string `json:"login"`
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Неверный формат данных", http.StatusBadRequest)
		return
	}

	hashedPassword, _ := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	query := `INSERT INTO users (login, email, password) VALUES ($1, $2, $3) RETURNING id`
	var newUserID int

	err := database.DB.QueryRow(query, req.Login, req.Email, string(hashedPassword)).Scan(&newUserID)
	if err != nil {
		http.Error(w, "Ошибка регистрации (логин или email заняты)", http.StatusConflict)
		return
	}

	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(map[string]string{"message": "Успешная регистрация"})
}

func (h *AuthHandler) Login(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Login    string `json:"login"`
		Password string `json:"password"`
	}
	json.NewDecoder(r.Body).Decode(&req)

	query := `SELECT id, password FROM users WHERE login = $1`
	var userID int
	var hashedPassword string

	err := database.DB.QueryRow(query, req.Login).Scan(&userID, &hashedPassword)
	if err != nil {
		http.Error(w, "Неверный логин или пароль", http.StatusUnauthorized)
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(hashedPassword), []byte(req.Password)); err != nil {
		http.Error(w, "Неверный логин или пароль", http.StatusUnauthorized)
		return
	}

	expirationTime := time.Now().Add(24 * time.Hour)
	claims := &jwt.RegisteredClaims{
		Subject:   fmt.Sprint(userID),
		ExpiresAt: jwt.NewNumericDate(expirationTime),
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	tokenString, _ := token.SignedString(h.JwtKey)

	json.NewEncoder(w).Encode(map[string]string{"token": tokenString})
}

// ЗАПРОС НА СБРОС ПАРОЛЯ (Отправка письма)
func (h *AuthHandler) ForgotPassword(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Email string `json:"email"`
	}
	json.NewDecoder(r.Body).Decode(&req)

	// Ищем пользователя
	var userID int
	query := `SELECT id FROM users WHERE email = $1`
	err := database.DB.QueryRow(query, req.Email).Scan(&userID)

	// Если email не найден — возвращаем ошибку 404
	if err != nil {
		http.Error(w, "Пользователь с такой почтой не найден", http.StatusNotFound)
		return
	}

	// Генерируем JWT-токен для сброса (живет 15 минут)
	expirationTime := time.Now().Add(15 * time.Minute)
	claims := &jwt.RegisteredClaims{
		Subject:   fmt.Sprint(userID),
		ExpiresAt: jwt.NewNumericDate(expirationTime),
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	resetToken, _ := token.SignedString(h.JwtKey)

	// Отправляем письмо!
	err = utils.SendResetEmail(req.Email, resetToken)
	if err != nil {
		log.Println("Ошибка отправки почты:", err) // Логируем для себя
		http.Error(w, "Ошибка отправки письма. Проверьте настройки SMTP.", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]string{"message": "Письмо с инструкцией отправлено на почту"})
}

// УСТАНОВКА НОВОГО ПАРОЛЯ (Через токен из письма)
func (h *AuthHandler) ResetPassword(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Token       string `json:"token"`
		NewPassword string `json:"new_password"`
	}
	json.NewDecoder(r.Body).Decode(&req)

	// Проверяем токен
	token, err := jwt.Parse(req.Token, func(token *jwt.Token) (interface{}, error) {
		return h.JwtKey, nil
	})

	if err != nil || !token.Valid {
		http.Error(w, "Неверный или просроченный токен", http.StatusBadRequest)
		return
	}

	claims := token.Claims.(jwt.MapClaims)
	userIDStr := claims["sub"].(string)
	userID, _ := strconv.Atoi(userIDStr)

	// Хешируем новый пароль
	hashedPassword, _ := bcrypt.GenerateFromPassword([]byte(req.NewPassword), bcrypt.DefaultCost)

	// Обновляем в БД
	query := `UPDATE users SET password = $1 WHERE id = $2`
	_, err = database.DB.Exec(query, string(hashedPassword), userID)
	if err != nil {
		http.Error(w, "Ошибка обновления пароля", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]string{"message": "Пароль успешно изменен"})
}

type ProfileResponse struct {
	ID                   int             `json:"id"`
	Login                string          `json:"login"`
	Name                 string          `json:"name"`
	Email                string          `json:"email"`
	Phone                string          `json:"phone"`
	Avatar               string          `json:"avatar,omitempty"`
	NotificationSettings json.RawMessage `json:"notification_settings"`
}

func (h *AuthHandler) GetProfile(w http.ResponseWriter, r *http.Request) {
	userIDStr, ok := r.Context().Value("userID").(string)
	if !ok {
		http.Error(w, "Неавторизованный доступ", http.StatusUnauthorized)
		return
	}
	userID, _ := strconv.Atoi(userIDStr)

	var p ProfileResponse
	var name, phone, avatar sql.NullString
	var settingsBytes []byte
	err := database.DB.QueryRow(
		`SELECT id, login, COALESCE(name, ''), email, COALESCE(phone, ''), COALESCE(avatar, ''), COALESCE(notification_settings, '{}'::jsonb) FROM users WHERE id = $1`,
		userID,
	).Scan(&p.ID, &p.Login, &name, &p.Email, &phone, &avatar, &settingsBytes)
	if err != nil {
		http.Error(w, "Пользователь не найден", http.StatusNotFound)
		return
	}

	p.Name = strings.TrimSpace(name.String)
	if p.Name == "" {
		p.Name = p.Login
	}
	p.Phone = phone.String
	p.Avatar = avatar.String
	if len(settingsBytes) > 0 {
		p.NotificationSettings = json.RawMessage(settingsBytes)
	} else {
		p.NotificationSettings = json.RawMessage(`{"emailNotifications":false,"pushNotifications":true,"deadlineReminders":true,"boardChanges":false}`)
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(p)
}

func (h *AuthHandler) UpdateProfile(w http.ResponseWriter, r *http.Request) {
	userIDStr, ok := r.Context().Value("userID").(string)
	if !ok {
		http.Error(w, "Неавторизованный доступ", http.StatusUnauthorized)
		return
	}
	userID, _ := strconv.Atoi(userIDStr)

	var req struct {
		Name                 *string          `json:"name"`
		Email                *string          `json:"email"`
		Phone                *string          `json:"phone"`
		Avatar               *string          `json:"avatar"`
		NotificationSettings *json.RawMessage `json:"notification_settings"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Неверный формат данных", http.StatusBadRequest)
		return
	}

	if req.Name != nil {
		_, err := database.DB.Exec(`UPDATE users SET name=$1 WHERE id=$2`, strings.TrimSpace(*req.Name), userID)
		if err != nil {
			http.Error(w, "Ошибка обновления имени", http.StatusInternalServerError)
			return
		}
	}
	if req.Email != nil {
		_, err := database.DB.Exec(`UPDATE users SET email=$1 WHERE id=$2`, strings.TrimSpace(*req.Email), userID)
		if err != nil {
			http.Error(w, "Почта уже занята или неверна", http.StatusConflict)
			return
		}
	}
	if req.Phone != nil {
		_, err := database.DB.Exec(`UPDATE users SET phone=$1 WHERE id=$2`, strings.TrimSpace(*req.Phone), userID)
		if err != nil {
			http.Error(w, "Ошибка обновления телефона", http.StatusInternalServerError)
			return
		}
	}
	if req.Avatar != nil {
		_, err := database.DB.Exec(`UPDATE users SET avatar=$1 WHERE id=$2`, *req.Avatar, userID)
		if err != nil {
			http.Error(w, "Ошибка обновления аватара", http.StatusInternalServerError)
			return
		}
	}
	if req.NotificationSettings != nil {
		_, err := database.DB.Exec(`UPDATE users SET notification_settings=$1 WHERE id=$2`, []byte(*req.NotificationSettings), userID)
		if err != nil {
			http.Error(w, "Ошибка обновления настроек", http.StatusInternalServerError)
			return
		}
	}

	h.GetProfile(w, r)
}
