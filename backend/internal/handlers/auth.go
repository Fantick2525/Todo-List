package handlers

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"strconv"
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

	// Если email не найден, все равно отвечаем 200 (защита от перебора)
	if err != nil {
		w.WriteHeader(http.StatusOK)
		json.NewEncoder(w).Encode(map[string]string{"message": "Если email существует, письмо отправлено"})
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
