# Животноводческие объекты по областям

Сайт для сбора данных от областей: количество молочно-товарных ферм, откормочных площадок и птицефабрик.
Сотрудник области входит по логину и вносит данные только по своей области. Администратор видит итоги
по республике, дату и автора каждого обновления, журнал изменений и назначает сотрудникам области.

Хранение данных и вход: Supabase. Хостинг: Vercel.

## Настройка

1. **Supabase** → New project. Затем SQL Editor → вставить содержимое `supabase.sql` → Run.
2. Supabase → Authentication → Users → Add user → Create new user: создайте себе пользователя
   (email, пароль, галочка «Auto Confirm User»).
3. SQL Editor → выполнить (со своим email):
   `update public.profiles set is_admin = true where email = 'ваш@email';`
4. Project Settings → API: скопировать Project URL и anon (publishable) key в `config.js`.
5. **Vercel** → Add New → Project → Import этот репозиторий → Deploy (настройки не нужны).
6. Сотрудников областей создавать так же, как в шаге 2, затем на сайте во вкладке «Пользователи» выбрать им область.
