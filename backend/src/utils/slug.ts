export function slugify(text: string): string {
    return text
        .toString()
        .toLowerCase()
        .trim()
        .replace(/[\s\W-]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

export async function generateUniqueSlug(dbClient: { query: (sql: string, params: any[]) => Promise<{ rows: any[] }> }, businessName: string): Promise<string> {
    const baseSlug = slugify(businessName) || 'organization';
    let slug = baseSlug;
    let counter = 1;

    while (true) {
        const { rows } = await dbClient.query(
            'SELECT id FROM organizations WHERE slug = $1 LIMIT 1',
            [slug]
        );

        if (rows.length === 0) {
            return slug;
        }
        counter++;
        slug = `${baseSlug}-${counter}`;
    }
}
