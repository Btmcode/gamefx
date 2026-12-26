/* E-posta gönderimi.
 * RESEND_API_KEY tanımlıysa Resend API ile gönderir; yoksa geliştirme
 * kolaylığı için bağlantıyı sunucu konsoluna yazar (production öncesi
 * anahtar girilmesi gerekir).
 */

export async function sendPasswordResetEmail(email: string, resetUrl: string): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    // Geliştirme modu: bağlantı konsola düşer, kullanıcıya gösterilmez.
    console.log(`[mail:dev] Şifre sıfırlama bağlantısı ${email} için: ${resetUrl}`);
    return true;
  }
  try {
    const from = process.env.MAIL_FROM?.trim() || "GameFX <noreply@gamefx.io>";
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: "GameFX şifre sıfırlama",
        html: `<p>GameFX hesabınız için şifre sıfırlama bağlantısı:</p><p><a href="${resetUrl}">${resetUrl}</a></p><p>Bu bağlantı 1 saat geçerlidir. İstemezseniz bu e-postayı yok sayın.</p>`,
        text: `GameFX şifre sıfırlama bağlantısı: ${resetUrl}\nBağlantı 1 saat geçerlidir.`,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
