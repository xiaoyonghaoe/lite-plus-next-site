import { installDemoRuntime } from './bootstrap';

// Side-effect module injected as the very first import of upstream main.tsx
// so window.fetch interception is guaranteed active before React mounts.
installDemoRuntime();
