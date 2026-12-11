import { test, expect } from '@playwright/test';

const normal = { id: 1, type: 'NORMAL', question: 'Что такое RPC?', answer: 'Удалённый вызов', options: [] };
const input = { id: 2, type: 'TEXT_INPUT', question: 'Сколько будет 2 + 2?', options: [] };
const choice = { id: 3, type: 'MULTIPLE_CHOICE', question: 'Выберите протоколы', options: [
  { id: 1, text: 'HTTP' }, { id: 2, text: 'AMQP' }
] };

async function openSession(page, cards) {
  await page.addInitScript(() => localStorage.setItem('auth-storage', JSON.stringify({
    state: { accessToken: 'test', refreshToken: null, user: null }, version: 0,
  })));
  await page.route('**/api/decks/1/study', route => route.fulfill({
    json: { deckTitle: 'Подготовка', cards },
  }));
  await page.goto('/decks/1/study');
}

test('самооценка, сохранение ответа после ошибки и новая сессия', async ({ page }) => {
  await openSession(page, [normal, input]);
  await page.route('**/api/cards/1/review', route => route.fulfill({ json: {rating: 'KNOW'} }));
  await expect(page.getByText('Пройдено карточек: 0 из 2 (0%)')).toBeVisible();
  await page.getByRole('button', {name:'Показать ответ'}).click();
  await page.getByRole('button', {name:'Знаю',exact:true}).click();
  await expect(page.getByText('Пройдено карточек: 1 из 2 (50%)')).toBeVisible();
  let attempts = 0;
  await page.route('**/api/cards/2/answer', route => {
    attempts++;
    return attempts === 1
      ? route.fulfill({status:503, json:{detail:'Сервис временно недоступен'}})
      : route.fulfill({json:{result:'INCORRECT', correctAnswer:'4'}});
  });
  await page.getByRole('textbox').fill('3');
  await page.getByRole('button', {name:'Проверить'}).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByText('Пройдено карточек: 1 из 2 (50%)')).toBeVisible();
  await page.getByRole('button', {name:'Проверить'}).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByText('Положительных ответов: 1 из 2 (50%)')).toBeVisible();
  await page.getByRole('button', {name:'Дальше'}).click();
  await expect(page.getByRole('heading', {name:'Колода пройдена!'})).toBeVisible();
  await expect(page.getByText(/Положительных ответов: 1 из 2/)).toBeVisible();
  await page.getByRole('button', {name:'Пройти еще раз'}).click();
  await expect(page.getByText('Пройдено карточек: 0 из 2 (0%)')).toBeVisible();
});

for (const [result, score] of [['CORRECT',1], ['PARTIAL',0]]) {
  test('оценка выбора вариантов: '+result, async ({page}) => {
    await openSession(page, [choice]);
    await page.route('**/api/cards/3/answer', route => route.fulfill({json:{result, correctOptionIds:[1,2]}}));
    await page.getByLabel('HTTP').check();
    if (result === 'CORRECT') await page.getByLabel('AMQP').check();
    await page.getByRole('button', { name:'Ответить' }).click();
    await expect(page.getByText(`Положительных ответов: ${score} из 1 (${score*100}%)`)).toBeVisible();
  });
}

test('пустая колода предлагает добавить карточки', async ({page}) => {
  await openSession(page, []);
  await expect(page.getByRole('link',{name:'Добавить карточки'})).toHaveAttribute('href','/decks/1');
});
