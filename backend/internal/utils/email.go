package utils

import (
	"crypto/tls"
	"fmt"
	"os"
	"strconv"
	"strings"

	"gopkg.in/gomail.v2"
)

func SendResetEmail(toEmail string, resetToken string) error {
	frontendURL := strings.TrimRight(os.Getenv("FRONTEND_URL"), "/")
	if frontendURL == "" {
		frontendURL = "http://localhost:5173"
	}
	resetLink := fmt.Sprintf("%s/reset-password?token=%s", frontendURL, resetToken)

	fromEmail := strings.TrimSpace(os.Getenv("SMTP_FROM"))
	if fromEmail == "" {
		fromEmail = strings.TrimSpace(os.Getenv("SMTP_USER"))
	}
	if fromEmail == "" {
		fromEmail = "noreply@taskboard.local"
	}

	m := gomail.NewMessage()
	m.SetHeader("From", fromEmail)
	m.SetHeader("To", toEmail)
	m.SetHeader("Subject", "Восстановление пароля — TaskBoard")

	m.SetBody("text/html", fmt.Sprintf(`
		<div style="margin: 0; padding: 32px 16px; background-color: #edf2f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; color: #1e293b;">
			<table role="presentation" cellpadding="0" cellspacing="0" width="100%%" style="max-width: 520px; margin: 0 auto; background-color: #ffffff; border-radius: 20px; overflow: hidden; box-shadow: 0 10px 25px rgba(23, 55, 120, 0.08); border: 1px solid #e2e8f0;">
				<tr>
					<td style="padding: 28px 32px 20px; text-align: center; border-bottom: 1px solid #f1f5f9;">
						<div style="font-size: 26px; font-weight: 800; color: #173778; letter-spacing: -0.5px;">TaskBoard</div>
						<div style="font-size: 13px; color: #64748b; margin-top: 4px;">Система управления задачами</div>
					</td>
				</tr>
				<tr>
					<td style="padding: 28px 32px;">
						<h2 style="margin: 0 0 12px; font-size: 20px; font-weight: 700; color: #0f172a;">Восстановление пароля</h2>
						<p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: #475569;">
							Мы получили запрос на смену пароля для вашего аккаунта. Нажмите на кнопку ниже, чтобы задать новый пароль:
						</p>
						<div style="text-align: center; margin: 28px 0;">
							<a href="%s" style="display: inline-block; padding: 14px 28px; background-color: #1d5bd8; color: #ffffff; font-size: 14px; font-weight: 700; text-decoration: none; border-radius: 12px;">Сбросить пароль</a>
						</div>
						<p style="margin: 0 0 8px; font-size: 12px; line-height: 1.5; color: #64748b;">
							Ссылка действует <b>15 минут</b>. Если кнопка не открывается, скопируйте и вставьте эту ссылку в браузер:
						</p>
						<p style="margin: 0; font-size: 12px; word-break: break-all; color: #1d5bd8;">%s</p>
					</td>
				</tr>
				<tr>
					<td style="padding: 18px 32px; background-color: #f8fafc; border-top: 1px solid #f1f5f9; text-align: center;">
						<p style="margin: 0; font-size: 12px; color: #94a3b8;">
							Если вы не запрашивали сброс пароля, просто проигнорируйте это письмо.
						</p>
					</td>
				</tr>
			</table>
		</div>
	`, resetLink, resetLink))

	// Настройка соединения (поддержка Mailpit на 1025 и внешнего SMTP на 465/587)
	port := 465
	if envPort := strings.TrimSpace(os.Getenv("SMTP_PORT")); envPort != "" {
		if parsed, err := strconv.Atoi(envPort); err == nil {
			port = parsed
		}
	}
	host := strings.TrimSpace(os.Getenv("SMTP_HOST"))
	user := strings.TrimSpace(os.Getenv("SMTP_USER"))
	pass := os.Getenv("SMTP_PASSWORD")

	d := gomail.NewDialer(host, port, user, pass)
	if port == 1025 || user == "" {
		d.SSL = false
		d.TLSConfig = &tls.Config{InsecureSkipVerify: true}
	} else {
		d.TLSConfig = &tls.Config{InsecureSkipVerify: true}
	}

	if err := d.DialAndSend(m); err != nil {
		return err
	}
	return nil
}
