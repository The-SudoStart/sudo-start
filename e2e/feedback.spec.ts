import { test, expect } from '@playwright/test';

test('feedback fields accept digits and keep the draft when page shortcuts are pressed', async ({ page }) => {
  let deliveryRequests = 0;
  await page.route('https://api.emailjs.com/**', async route => {
    deliveryRequests++;
    await route.abort();
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Start with Linux', exact: true }).click();
  await page.getByRole('button', { name: 'Add defaults', exact: true }).click();
  await page.getByRole('button', { name: 'Send feedback', exact: true }).click();
  const dialog = page.getByRole('dialog');
  const message = dialog.getByLabel('Your feedback', { exact: true });
  const email = dialog.getByLabel('Email for a reply', { exact: false });
  await message.pressSequentially('Feedback 1234567890');
  await email.pressSequentially('user1234567890@example.com');
  await expect(message).toHaveValue('Feedback 1234567890');
  await expect(email).toHaveValue('user1234567890@example.com');
  await email.press('Control+Enter');
  await email.press('Meta+Enter');
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(/#catalog$/);
  await expect(message).toHaveValue('Feedback 1234567890');
  expect(deliveryRequests).toBe(0);
  await email.press('Escape');
  await expect(dialog).not.toBeVisible();
});

test('sticky categories stay below the navbar after scrolling and resizing', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start with Linux', exact: true }).click();
  for (const width of [390, 320, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    // Scrolling the viewport models a user reaching the sticky category bar.
    await page.mouse.wheel(0, 650);
    const navbar = page.locator('nav').first();
    const categories = page.getByRole('region', { name: 'Tool categories' });
    await expect.poll(async () => {
      const navBox = await navbar.boundingBox();
      const categoryBox = await categories.boundingBox();
      return navBox && categoryBox ? categoryBox.y - (navBox.y + navBox.height) : -1;
    }).toBeGreaterThanOrEqual(0);
    const feedback = navbar.getByRole('button', { name: 'Send feedback', exact: true });
    await expect(feedback).toBeVisible();
    const feedbackBox = await feedback.boundingBox();
    expect(feedbackBox!.x + feedbackBox!.width).toBeLessThanOrEqual(width);
  }
});
