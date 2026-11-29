package main

import (
	"fmt"
	"log"
	"net/http"
	"os"
	"strings"

	"github.com/Fantick2525/Todo-List/backend/internal/database"
	"github.com/Fantick2525/Todo-List/backend/internal/handlers"
	"github.com/Fantick2525/Todo-List/backend/internal/middleware"
	"github.com/Fantick2525/Todo-List/backend/internal/ws"
	"github.com/joho/godotenv"
)

// Middleware для поддержки CORS при локальной разработке и работе из браузера
func corsMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")

		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusOK)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func main() {
	if err := godotenv.Load(".env"); err != nil {
		log.Println("Файл .env не найден")
	}

	database.InitDB()

	jwtKey := []byte(os.Getenv("JWT_SECRET"))
	if len(jwtKey) == 0 {
		jwtKey = []byte("super_secret_jwt_key_taskboard_2026")
	}
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	// Инициализация WebSocket-хаба и обработчиков
	wsHub := ws.NewHub()
	authHandler := &handlers.AuthHandler{JwtKey: jwtKey}
	taskHandler := &handlers.TaskHandler{Hub: wsHub}
	projectHandler := &handlers.ProjectHandler{Hub: wsHub}
	reportHandler := &handlers.ReportHandler{}

	mux := http.NewServeMux()

	// Публичные маршруты (Арсений) и WebSocket
	mux.HandleFunc("/ws", wsHub.HandleWS(jwtKey))
	mux.HandleFunc("/register", authHandler.Register)
	mux.HandleFunc("/login", authHandler.Login)
	mux.HandleFunc("/forgot-password", authHandler.ForgotPassword)
	mux.HandleFunc("/reset-password", authHandler.ResetPassword)

	// Защищенные маршруты
	protectedMux := http.NewServeMux()
	protectedMux.HandleFunc("/profile", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodGet {
			authHandler.GetProfile(w, r)
		} else if r.Method == http.MethodPut {
			authHandler.UpdateProfile(w, r)
		} else {
			http.Error(w, "Метод не разрешен", http.StatusMethodNotAllowed)
		}
	})

	// === Маршруты для задач (Сергей) ===
	protectedMux.HandleFunc("/tasks", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodGet {
			taskHandler.GetTasks(w, r)
		} else if r.Method == http.MethodPost {
			taskHandler.CreateTask(w, r)
		} else {
			http.Error(w, "Метод не разрешен", http.StatusMethodNotAllowed)
		}
	})

	protectedMux.HandleFunc("/tasks/", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/tasks/trash" && r.Method == http.MethodDelete {
			taskHandler.EmptyTrash(w, r)
		} else if strings.HasSuffix(r.URL.Path, "/restore") && r.Method == http.MethodPatch {
			taskHandler.RestoreTask(w, r)
		} else if strings.HasSuffix(r.URL.Path, "/complete") && r.Method == http.MethodPatch {
			taskHandler.CompleteTask(w, r)
		} else if r.Method == http.MethodPut {
			taskHandler.UpdateTask(w, r)
		} else if r.Method == http.MethodDelete {
			taskHandler.DeleteTask(w, r)
		} else {
			http.Error(w, "Метод не разрешен", http.StatusMethodNotAllowed)
		}
	})

	// === Маршруты для проектов (папок) ===
	protectedMux.HandleFunc("/projects", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodGet {
			projectHandler.GetProjects(w, r)
		} else if r.Method == http.MethodPost {
			projectHandler.CreateProject(w, r)
		} else {
			http.Error(w, "Метод не разрешен", http.StatusMethodNotAllowed)
		}
	})

	protectedMux.HandleFunc("/projects/", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPut {
			projectHandler.UpdateProject(w, r)
		} else if r.Method == http.MethodDelete {
			projectHandler.DeleteProject(w, r)
		} else {
			http.Error(w, "Метод не разрешен", http.StatusMethodNotAllowed)
		}
	})

	// === Маршруты для отчетов (Сергей) ===
	protectedMux.HandleFunc("/reports", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodGet {
			reportHandler.GetReport(w, r)
		} else {
			http.Error(w, "Метод не разрешен", http.StatusMethodNotAllowed)
		}
	})
	protectedMux.HandleFunc("/reports/pdf", func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodGet {
			reportHandler.DownloadReportPDF(w, r)
		} else {
			http.Error(w, "Метод не разрешен", http.StatusMethodNotAllowed)
		}
	})

	// Подключаем Middleware
	mux.Handle("/api/", http.StripPrefix("/api", middleware.AuthMiddleware(jwtKey)(protectedMux)))

	fmt.Printf("Сервер запущен на порту %s...\n", port)
	if err := http.ListenAndServe(":"+port, corsMiddleware(mux)); err != nil {
		log.Fatal("Ошибка запуска сервера:", err)
	}
}
