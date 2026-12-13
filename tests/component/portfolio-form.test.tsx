import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const push = vi.fn();
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));

vi.mock("@/app/[locale]/admin/portfolio/actions", () => ({
  createPortfolioAction: vi.fn(),
  updatePortfolioAction: vi.fn(),
}));

import { PortfolioForm, EMPTY_PORTFOLIO_FORM } from "@/features/admin/components/portfolio-form";
import { createPortfolioAction, updatePortfolioAction } from "@/app/[locale]/admin/portfolio/actions";

describe("PortfolioForm", () => {
  beforeEach(() => vi.clearAllMocks());

  it("auto-generates the slug from the Turkish title until edited by hand", async () => {
    render(<PortfolioForm locale="tr" />);
    await userEvent.type(screen.getByLabelText(/Başlık \(TR\)/), "Şık Kampanya");
    expect(screen.getByLabelText(/Slug/)).toHaveValue("sik-kampanya");

    await userEvent.clear(screen.getByLabelText(/Slug/));
    await userEvent.type(screen.getByLabelText(/Slug/), "ozel");
    await userEvent.type(screen.getByLabelText(/Başlık \(TR\)/), " 2");
    expect(screen.getByLabelText(/Slug/)).toHaveValue("ozel");
  });

  it("submits parsed tags and year, then navigates to the edit page", async () => {
    vi.mocked(createPortfolioAction).mockResolvedValue({ ok: true, data: { id: "pf1" } });
    render(<PortfolioForm locale="tr" />);

    await userEvent.type(screen.getByLabelText(/Başlık \(TR\)/), "Proje");
    await userEvent.type(screen.getByLabelText("Etiketler"), "Meta, , SEO");
    await userEvent.type(screen.getByLabelText("Yıl"), "2026");
    await userEvent.click(screen.getByRole("button", { name: "Çalışmayı Oluştur" }));

    await waitFor(() => expect(createPortfolioAction).toHaveBeenCalledTimes(1));
    const [locale, payload] = vi.mocked(createPortfolioAction).mock.calls[0];
    expect(locale).toBe("tr");
    expect(payload).toMatchObject({ slug: "proje", titleTr: "Proje", tags: ["Meta", "SEO"], year: 2026 });
    await waitFor(() => expect(push).toHaveBeenCalledWith("/tr/admin/portfolio/pf1"));
  });

  it("shows the server error message", async () => {
    vi.mocked(updatePortfolioAction).mockResolvedValue({ ok: false, error: "Bu slug başka bir portfolyo çalışmasında kullanılıyor" });
    render(<PortfolioForm locale="tr" itemId="pf1" initial={{ ...EMPTY_PORTFOLIO_FORM, slug: "x", titleTr: "X" }} />);

    await userEvent.click(screen.getByRole("button", { name: "Kaydet" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/slug başka bir/);
  });
});
