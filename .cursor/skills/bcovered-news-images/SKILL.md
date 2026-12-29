---
name: bcovered-news-images
description: Directs fal-generated photos for BCovered news articles. Use when changing the news image pipeline, writing news photo prompts, or when news photos look repetitive or off-brand.
---

# BCovered news images

Adapted from the Fintastic Worlds `tino-image`, `fd-photographer` and `fal-vision` skills.

## Where it lives

| Piece | File |
| --- | --- |
| Shot slots, looks, briefs, prompt | `supabase/functions/website-news-worker/imageRules.ts` (pure, tested in `src/pages/migration/forms/website.test.ts`) |
| Director, generation, review, storage | `supabase/functions/website-news-worker/images.ts` |
| `image` action and daily hand-off | `supabase/functions/website-news-worker/index.ts` |
| Editor and settings | `src/pages/migration/admin/NewsAdmin.tsx` |

## Pipeline

1. The daily generator saves the article with a stock photo from `CATEGORY_IMAGES`.
2. `website_news_image_dispatch` starts a separate `image` run, so the article is safe and the photo has its own time limit.
3. Gemini writes a JSON brief from the title, summary and profile. If that fails, the category recipe in `fallbackBrief` is used.
4. `composePrompt` builds labelled lines: Purpose, Idea, Hero, Scene, Composition, Camera, Light, Colour, Styling, Finish, Avoid.
5. `openai/gpt-image-2` renders 1536x864 at `medium` quality as webp, tagged `website-news-image`.
6. A Gemini vision check rejects text, logos, deformities, gore and off-topic scenes. One retry is allowed.
7. The photo is copied to `media-images/<tenant>/website/news/` and saved on `news_articles.image_url`. fal URLs are temporary.

## Rules

- One specific visual idea from the article.
- Rotate `SHOTS` and skip recently used slots. Pass recent concepts to the director so ideas do not repeat.
- One look per photo from `LOOKS`.
- Fictional South African people and places. Right-hand-drive cars, traffic on the left.
- No text in the image. The page shows the title.
- Calm tone. No real people or companies, logos, readable plates or documents, injury or insurance clichés.
- Subtle Cello `#243665` and Vista `#8BD8BD` accents.
- Keep the subject in the central 70 percent: cards crop at 1.92:1 and the article hero at 1.5:1.

## Cost and control

- Runs are logged in `research_runs` with `strategy_key = 'website_news_image'` and count against `news_daily_budget_usd`.
- `website_settings.news_images_enabled` switches automatic photos on or off.
- `news_articles.image_meta` holds the shot, look, concept, prompt, model and cost. It is not readable by anonymous visitors.
- Photos made in the editor only go live when the admin saves.
