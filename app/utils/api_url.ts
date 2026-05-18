
export const getApiUrl = () => {
    //const debuggerHost = Constants.expoConfig?.hostUri;

    if (__DEV__) {
        //const api = debuggerHost?.split(':')[0];
        //return `https://pendulous-jacob-sheathlike.ngrok-free.dev`;
        return `https://web-production-4a4ac.up.railway.app`.replace(/\/$/, '');
    }
    return `https://web-production-4a4ac.up.railway.app`.replace(/\/$/, '');
}

export const getWsUrl = () => {
    //const debuggerHost = Constants.expoConfig?.hostUri;

    if (__DEV__) {
        //return `wss://pendulous-jacob-sheathlike.ngrok-free.dev`;
        return `wss://web-production-4a4ac.up.railway.app`.replace(/\/$/, '');
    }
    return `wss://web-production-4a4ac.up.railway.app`.replace(/\/$/, '');
}