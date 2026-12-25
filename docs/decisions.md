# Design decisions

Short notes on what was chosen and why.

1. **One backend, one database.** A single FastAPI app is enough for 200 shops and is easy to run and explain.
2. **Native PostgreSQL for local development, Docker Compose for everything else.** The development PC has
   too little memory for Docker Desktop, so CI builds and starts the Compose stack to prove it works.
3. **Real rain, synthetic sales.** Floods in the generated data are placed on days when Open-Meteo recorded
   heavy rain in Bengaluru, so the rainfall check uses real evidence.
4. **Peers decide, rain supports.** A bandh or road dig has no rain, and rainfall data is too coarse to
   separate nearby PIN codes. Rain can strengthen a decision but is never required.
5. **Five shop categories.** With 200 shops in 4 PIN codes this leaves about 10 comparable shops per group.
6. **Median baseline, not a machine-learning forecast.** It is easy to explain and one bad day barely moves it.
7. **No penalty, but interest continues.** Offers show the extra interest in rupees instead of hiding it.
8. **Consent, then lender approval, then loan change.** Neither side can change the loan alone.
