# What2Eat

A simple Foodpanda/Grab-like frontend built with Tailwind CSS.

Features:
- Search by shop/menu name
- Filters: type (from data), price range, favorites-only
- Random button (respects current filters)
- Card grid with images, price, rating, type tag
- Favorite button (saved in localStorage)
- Review modal (add reviews, stored in localStorage; rating auto-averages)

## Run locally
Because `fetch("data.json")` requires a web server, please run a simple static server in this folder.

Windows (cmd.exe) options:

Using Python (3.x):
```
python -m http.server 5173
```
Then open:
```
http://localhost:5173/
```

Using Node (http-server):
```
npx http-server -p 5173
```
Then open:
```
http://localhost:5173/
```

## Data format
`data.json` expects an array of items with fields:
```
{
  "id": number,
  "name": string,
  "price": number,
  "type": string,       // e.g., "อาหารคาว", "เครื่องดื่ม"
  "menu": string,
  "rating": number,     // base rating, used if no reviews
  "reviews": []         // optional array of { rating, comment, ts }
  // optional local image file placed under Img/ folder
  "image": "khao_mun_gai.jpg"
}
```

Reviews and favorites are saved in browser `localStorage` using keys:
- `w2e_favorites`: array of item ids
- `w2e_reviews`: map from item id to array of reviews

## Notes
- Images: If `image` is provided, the app loads `Img/<filename>`.
  - Place your files under `Img/` next to `index.html`.
  - Example: `"image": "khao_mun_gai.jpg"` loads `Img/khao_mun_gai.jpg`.
  - If no `image` field, it falls back to Unsplash (`source.unsplash.com`).
- If you filter to favorites and none exist, the list will be empty.
- Random picks from the current filtered list.
