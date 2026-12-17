import 'dotenv/config';
import express from 'express';
import { fileURLToPath } from 'node:url';
import downloadHandler from './api/download.js';

const app = express();
const publicDirectory = fileURLToPath(new URL('./public/', import.meta.url));

app.use(express.static(publicDirectory));
app.get('/api/download', downloadHandler);

const port = Number(process.env.PORT || 3000);
app.listen(port, '127.0.0.1', () => {
  console.log(`Locked-In storefront running at http://127.0.0.1:${port}`);
});
