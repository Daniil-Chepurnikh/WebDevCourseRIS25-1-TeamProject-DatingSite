import { createApp } from './app.js';
import { config } from './config.js';

createApp().listen(config.PORT, () => {
  console.log(`Blizko API listening on port ${config.PORT}`);
});
