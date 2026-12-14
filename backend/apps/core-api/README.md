# API Endpoints
## Product
- `http://localhost:3000/api/internal/products/search-by-tag`
- `http://localhost:3000/api/internal/products/check`

## Useful Terminal Commands (Fish Terminal)
### Testing search API
```bash
curl -i -X POST http://localhost:3000/api/internal/products/search-by-tag \
        -H "Content-Type: application/json" \
        -H "x-internal-secret: $SECRET" \
        -d '{"query":"rice"}'
```
### Testing product check API
```bash
curl -i -X POST http://localhost:3000/api/internal/products/check \
        -H "Content-Type: application/json" \
        -H "x-internal-secret: $SECRET" \
        -d '{"name":"Basmati Rice 5kg"}'
```
