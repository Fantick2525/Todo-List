package utils

import (
	"crypto/tls"
	"fmt"
	"os"

	"gopkg.in/gomail.v2"
)

func SendResetEmail(toEmail string, resetToken string) error {
	// Формируем ссылку для фронтенда
	resetLink := fmt.Sprintf("http://localhost:3000/reset-password?token=%s", resetToken)

	m := gomail.NewMessage()
	m.SetHeader("From", os.Getenv("SMTP_USER"))
	m.SetHeader("To", toEmail)
	m.SetHeader("Subject", "Восстановление пароля - Lean Todo List")

	m.SetBody("text/html", fmt.Sprintf(`
		<div style="font-family: Arial, sans-serif; padding: 20px;">
			<h2>Восстановление пароля</h2>
			<p>Вы запросили сброс пароля в системе <b>Lean Todo List</b>.</p>
			<p>Чтобы установить новый пароль, нажмите на кнопку ниже:</p>
			<a href="%s" style="display: inline-block; padding: 10px 20px; background-color: #007bff; color: white; text-decoration: none; border-radius: 5px;">Сбросить пароль</a>
			<p style="margin-top: 20px; font-size: 12px; color: gray;">Если вы не запрашивали сброс, просто проигнорируйте это письмо.</p>
		</div>
	`, resetLink))

	// Настройка соединения
	port := 465
	d := gomail.NewDialer(os.Getenv("SMTP_HOST"), port, os.Getenv("SMTP_USER"), os.Getenv("SMTP_PASSWORD"))
	d.TLSConfig = &tls.Config{InsecureSkipVerify: true} // Для MVP отключаем строгую проверку сертификата

	if err := d.DialAndSend(m); err != nil {
		return err
	}
	return nil
}
