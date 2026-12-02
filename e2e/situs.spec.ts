import type { Page } from "@playwright/test";
import { expect, test } from "./bantu";

const KELAS = "50-video-strategi-bisnis-yoso-lukito";

test("beranda tampil", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/SDBI/);
  await expect(page.locator("h1")).toHaveCount(1);
});

test("blog: cari, lalu buka artikelnya", async ({ page }) => {
  await page.goto("/blog");
  await page.waitForLoadState("networkidle");
  await page.locator("#cari-artikel").fill("bisnis");
  await expect(page).toHaveURL(/\?q=bisnis$/);
  // Ketikan tidak boleh tertimpa hasil pencarian yang datang belakangan (16 Okt 2026).
  await expect(page.locator("#cari-artikel")).toHaveValue("bisnis");

  await page.locator("article a, a:has(h2), a:has(h3)").filter({ visible: true }).first().click();
  await expect(page.locator("h1")).toHaveCount(1);
});

async function isiPembeli(page: Page) {
  await page.goto(`/e-course/${KELAS}`);
  await page.waitForLoadState("networkidle");
  // Form pembeli hanya ada kalau build memakai NEXT_PUBLIC_CHECKOUT_ENABLED=true; tanpa itu
  // "Beli Sekarang" jadi tautan WhatsApp. CI dan production menyalakannya lewat variabel
  // GitHub, .env.local di laptop biasanya tidak, jadi di laptop tes ini dilewati. Di CI
  // tidak pernah dilewati: form yang hilang di sana berarti checkout production ikut hilang.
  test.skip(
    !process.env.CI && (await page.locator(`#name-${KELAS}`).count()) === 0,
    "Checkout mati di build ini (NEXT_PUBLIC_CHECKOUT_ENABLED bukan true).",
  );
  await page.locator(`#name-${KELAS}`).filter({ visible: true }).fill("Tes Otomatis");
  await page.locator(`#email-${KELAS}`).filter({ visible: true }).fill("tes.otomatis@gmail.com");
  await page.locator(`#phone-${KELAS}`).filter({ visible: true }).fill("081234567890");
}

test("beli e-course: data pembeli sampai ke Midtrans, lalu halaman berhasil", async ({ page }) => {
  // Midtrans dipalsukan di dua titik: pembuatan transaksi di server, dan popup Snap di browser.
  let dikirim: Record<string, string> | undefined;
  await page.route("**/api/midtrans/transaction", async (route) => {
    dikirim = route.request().postDataJSON();
    await route.fulfill({ json: { token: "token-tes", orderId: "SDBI-TES" } });
  });
  await page.addInitScript(() => {
    (window as unknown as { snap: unknown }).snap = {
      pay: (_token: string, cb: { onSuccess: () => void }) => cb.onSuccess(),
    };
  });

  await isiPembeli(page);
  await page.getByRole("button", { name: "Beli Sekarang" }).filter({ visible: true }).click();

  await expect(page).toHaveURL(new RegExp(`/e-course/${KELAS}\\?status=berhasil$`));
  expect(dikirim).toEqual({ slug: KELAS, name: "Tes Otomatis", email: "tes.otomatis@gmail.com", phone: "081234567890" });
});

test("beli e-course: transaksi gagal dibuat, pembeli diberi tahu", async ({ page }) => {
  await page.route("**/api/midtrans/transaction", (route) =>
    route.fulfill({ status: 500, json: { error: "Gagal menyimpan data order." } }),
  );
  await isiPembeli(page);
  await page.getByRole("button", { name: "Beli Sekarang" }).filter({ visible: true }).click();
  await expect(page.getByText("Gagal menyimpan data order.").filter({ visible: true })).toBeVisible();
});

test("konsultasi: isian kosong ditahan dan ditunjukkan", async ({ page }) => {
  let terkirim = false;
  await page.route("**/api/konsultasi", (route) => {
    terkirim = true;
    return route.fulfill({ json: { ok: true } });
  });
  await page.goto("/konsultasi");
  await page.waitForLoadState("networkidle");
  await page.locator("form button[type=submit]").click();

  await expect(page.getByText("Nama lengkap wajib diisi.")).toBeVisible();
  await expect(page.locator("#konsultasi-nama")).toBeFocused();
  expect(terkirim).toBe(false);
});
