const currencies = ['USD', 'GBP', 'AED', 'SAR', 'QAR', 'KWD', 'EUR', 'CAD', 'AUD'];
const basePrices = [2999, 4999, 7999];
let snapshot;
let refresh;

async function getPrices() {
  if (snapshot?.expires > Date.now()) return snapshot;
  refresh ??= (async () => {
    try {
      const response = await fetch('https://open.er-api.com/v6/latest/PKR', {
        signal: AbortSignal.timeout(4000)
      });
      if (!response.ok) throw new Error('Exchange rates unavailable');
      const {rates, time_last_update_unix: updated} = await response.json();
      const prices = Object.fromEntries(currencies.map(code => {
        const rate = rates?.[code];
        if (!(Number.isFinite(rate) && rate > 0)) throw new Error('Invalid exchange rate');
        return [code, basePrices.map(price => price * rate)];
      }));
      snapshot = {prices, updated, expires: Date.now() + 3600000};
      return snapshot;
    } catch (error) {
      if (!snapshot) throw error;
      snapshot.expires = Date.now() + 300000;
      return snapshot;
    } finally {
      refresh = undefined;
    }
  })();
  return refresh;
}

export function registerPublicSite(app, db, auth, rateLimit) {
  app.get('/public-prices', async (_req, res) => {
    try {
      const {prices, updated} = await getPrices();
      res.set('Cache-Control', 'public, max-age=300').json({prices, updated});
    } catch {
      res.sendStatus(503);
    }
  });

  const enquiryLimit = rateLimit({windowMs: 600000, limit: 8, standardHeaders: 'draft-8', legacyHeaders: false});
  app.post('/public-enquiries', enquiryLimit, async (req, res) => {
    const {kind, gymName, contactName, email, members} = req.body ?? {};
    const validName = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 120;
    if (!['trial', 'demo'].includes(kind) || !validName(gymName) || !validName(contactName) ||
        typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        (members !== null && (!Number.isInteger(members) || members < 0 || members > 1000000))) {
      return res.status(400).json({error: 'Check your details and try again.'});
    }
    await db.query(
      `INSERT INTO public_enquiries (kind, gym_name, contact_name, email, member_count)
       VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING`,
      [kind, gymName.trim(), contactName.trim(), email.toLowerCase(), members]
    );
    res.sendStatus(202);
  });

  app.get('/platform-enquiries', auth, async (req, res) => {
    if (req.user.role !== 'superadmin') return res.sendStatus(403);
    const {rows} = await db.query(
      'SELECT kind,gym_name,contact_name,email,member_count,created_at FROM public_enquiries ORDER BY created_at DESC LIMIT 100'
    );
    res.set('Cache-Control', 'no-store').json(rows);
  });
}
