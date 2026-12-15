# API Endpoints
## Product
- `http://localhost:3000/api/internal/products/search-by-tag`
- `http://localhost:3000/api/internal/products/check`

## Useful Terminal Commands (Fish Terminal)
### Injecting SECRET to session
```bash
export SECRET=$(grep ^INTERNAL_SERVICE_SECRET .env | cut -d= -f2)
```
### Testing search API
```bash
curl -i -X POST http://localhost:3000/api/internal/products/search-by-tag \
        -H "Content-Type: application/json" \
        -H "x-internal-secret: $SECRET" \
        -d '{"query":"rice"}'
```
### Testing Check Product API
```bash
curl -i -X POST http://localhost:3000/api/internal/products/check \
        -H "Content-Type: application/json" \
        -H "x-internal-secret: $SECRET" \
        -d '{"name":"Basmati Rice 5kg"}'
```
### Testing Create Product API
```bash
❯ curl -i -X POST http://localhost:3000/api/internal/products/create \
        -H "Content-Type: application/json" \
        -H "x-internal-secret: $SECRET" \
        -d '{"name":"Fortune Rice Bran Oil 5ltr. (pet)","price":1050.5,"unit":"1 piece","source":"test","checked":true,"category":"870add00-432e-4116-a401-cb7e7109cdad"}'
```
