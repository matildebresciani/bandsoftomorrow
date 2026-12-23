import canUseDOM from './can-use-dom';

/** Next injects the validated public origin at build time. */
export function getServerSideURL() {
    const origin = process.env.NEXT_PUBLIC_SERVER_URL;
    if (!origin) throw new Error('Missing validated public origin');
    return origin;
}

/** Keep interactive previews on their current deployment, including branch aliases. */
export function getClientSideURL() {
    return canUseDOM ? window.location.origin : getServerSideURL();
}
