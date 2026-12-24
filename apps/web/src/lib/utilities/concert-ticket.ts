/** Only absolute web links should make a concert card interactive. */
export function concertTicketUrl(value?: string | null) {
    const url = value?.trim();
    if (!url || !/^https?:\/\/[^/\\\s]/i.test(url) || /[\s\\]/.test(url) || !URL.canParse(url)) {
        return null;
    }
    return url;
}
