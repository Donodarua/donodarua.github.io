// A guest joins the host's room by the link, the game starts and both see the same moves.
import { expect, test, type Browser, type Page } from '@playwright/test';

async function player(browser: Browser, name: string, url = '/'): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(url);
  await page.getByPlaceholder('Como te chamam?').fill(name);
  await page.getByRole('button', { name: 'Salvar perfil' }).click();
  return page;
}

test('host and guest play in the same room', async ({ browser }) => {
  const host = await player(browser, 'Anfitriã');
  await host.getByRole('button', { name: 'Criar sala' }).click();
  await expect(host).toHaveURL(/sala=[A-Z0-9]+/, { timeout: 30_000 });
  const code = new URL(host.url()).searchParams.get('sala');
  expect(code).toBeTruthy();

  const guest = await player(browser, 'Convidado', `/?sala=${code}`);
  await guest.getByRole('button', { name: 'Entrar', exact: true }).click();

  // The host sees the guest in the lobby and starts the game.
  await expect(host.getByText('Convidado').first()).toBeVisible({ timeout: 30_000 });
  await host.getByRole('button', { name: 'Começar a partida' }).click();

  // Both see the board; the host plays first.
  await expect(host.getByRole('button', { name: /Rolar dados/ })).toBeVisible({ timeout: 15_000 });
  await expect(guest.getByText(/Anfitriã/).first()).toBeVisible();
  await host.getByRole('button', { name: /Rolar dados/ }).click();

  // The guest gets the move through the host's state patches.
  await expect(guest.getByText(/Anfitriã tirou \d e \d/).first()).toBeVisible({ timeout: 15_000 });
});
