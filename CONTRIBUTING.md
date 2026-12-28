# Team workflow

`main` must always run. Nobody commits or pushes to it directly: every change goes through a branch and a pull request.

## Once per laptop

Run inside the project folder:

```powershell
git config pull.rebase true
git config rebase.autoStash true
git config push.autoSetupRemote true
git config fetch.prune true
```

## Start a task

One task, one branch, named `fitur/<short-name>` or `fix/<short-name>`.

```powershell
git switch main
git pull
git switch -c fitur/short-name
```

## Commit and push

```powershell
git status
git add path/to/file
git commit -m "Add round filter to Round Lab"
git pull origin main
git push
```

- Check `git status` before `git add`, and add only the files you meant to change.
- Keep commits small. The message says what changed.
- If `git pull origin main` reports a conflict, fix the marked files, `git add` them, then run `git rebase --continue`. Ask the person who wrote the other change when unsure.
- If Git rejects a push after a rebase, run `git push --force-with-lease`, only on your own branch. Never force push `main`.

## Pull request

1. Open a pull request into `main` on GitHub.
2. Run the tests listed in the [README](README.md#tests).
3. Another team member reviews it, then merges with **Squash and merge** and deletes the branch.
4. Everyone else runs `git switch main` and `git pull`.

## Never commit

- `.env`, `.env.openrouter` or any API key.
- GRID data, including `backend/data/`.

## Change the database

1. Add a new file in `backend/app/migrations`, such as `0002_add_plan_priority.sql`. Never edit a file that is already on `main`: databases that ran it will not run it again.
2. Update the model in `backend/app/store.py`. Field names match column names. A new table also needs `id`, `owner_id`, `created_at`, `updated_at` and one line in `COLLECTIONS`.
3. Run `docker compose up -d --build`. The backend applies the new file when it starts.

```sql
ALTER TABLE plan_items ADD COLUMN priority INTEGER NOT NULL DEFAULT 0;
```

In a page, use `useRows("plan-items")` from `frontend/app/components/store.ts` to list, add, update and remove rows.

Before opening a pull request, check that no one else added a migration with the same number.

## When you edit menus

- Keep the `useCoachView(...)` call in each page. It tells the AI coach what is on screen.
- Tell the AI coach owner about a new menu, so its guide can be added.
