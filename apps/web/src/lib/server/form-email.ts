const escapeHtml = (text: string) =>
    text
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');

/** Escape plain text only at the HTML boundary, keeping the mail headers and attachment names intact. */
export function formatFormEmail(subject: string, rows: ReadonlyMap<string, string[]>) {
    const messageBodyHtml = Array.from(rows.entries())
        .map(([key, values]) => {
            return `
            <tr>
                <td style="padding: 10px; border: 1px solid #eee; font-weight: bold; background: #fafafa; width: 200px;">
                    ${escapeHtml(key)}
                </td>
                <td style="padding: 10px; border: 1px solid #eee;">
                    ${values.map(escapeHtml).join('<br>')}
                </td>
            </tr>
        `;
        })
        .join('');

    return `
    <div style="font-family: Arial, sans-serif; color: #333; padding: 20px;">
        <h1 style="font-size: 24px; margin-bottom: 20px;">${escapeHtml(subject)}</h1>

        <table style="width: 100%; border-collapse: collapse; font-size: 16px;">
            <tbody>
                ${messageBodyHtml}
            </tbody>
        </table>
    </div>
`;
}
