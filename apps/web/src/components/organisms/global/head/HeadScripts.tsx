import { GoogleTagManager } from '@next/third-parties/google';

const HeadScripts = () => {
    if (process.env.VERCEL_TARGET_ENV !== 'production') return null;
    return (
        <>
            <GoogleTagManager gtmId="GTM-test1234" />
        </>
    );
};

export default HeadScripts;
