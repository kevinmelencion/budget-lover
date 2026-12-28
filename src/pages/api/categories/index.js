import sql from '../../../lib/db.js';

export async function GET() {
  try {
    const categories = await sql`
      SELECT * FROM categories
      ORDER BY type ASC, name ASC
    `;

    return new Response(
      JSON.stringify({ success: true, categories }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('Error fetching categories:', err);
    return new Response(
      JSON.stringify({ success: false, error: err.message || 'Internal server error' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

export async function POST({ request }) {
  try {
    let body;
    try {
      body = await request.json();
    } catch {
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid JSON payload' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const { name, type, icon } = body || {};

    if (!name || typeof name !== 'string' || name.trim() === '') {
      return new Response(
        JSON.stringify({ success: false, error: 'Category name is required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const trimmedName = name.trim();
    if (trimmedName.length > 50) {
      return new Response(
        JSON.stringify({ success: false, error: 'Category name must be 50 characters or fewer' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (type !== 'INCOME' && type !== 'EXPENSE') {
      return new Response(
        JSON.stringify({ success: false, error: "Type must be either 'INCOME' or 'EXPENSE'" }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const trimmedIcon =
      typeof icon === 'string' && icon.trim().length > 0 ? icon.trim().slice(0, 30) : 'tag';

    const existing = await sql`
      SELECT id FROM categories
      WHERE LOWER(name) = LOWER(${trimmedName})
        AND type = ${type}::transaction_type
      LIMIT 1
    `;

    if (existing.length > 0) {
      return new Response(
        JSON.stringify({
          success: false,
          error: `A ${type.toLowerCase()} category named "${trimmedName}" already exists.`,
        }),
        { status: 409, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const [insertedRow] = await sql`
      INSERT INTO categories (name, type, icon)
      VALUES (${trimmedName}, ${type}::transaction_type, ${trimmedIcon})
      RETURNING *
    `;

    return new Response(
      JSON.stringify({ success: true, category: insertedRow }),
      { status: 201, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    if (err?.code === '23505') {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'A category with this name and type already exists.',
        }),
        { status: 409, headers: { 'Content-Type': 'application/json' } }
      );
    }

    console.error('Error creating category:', err);
    return new Response(
      JSON.stringify({ success: false, error: err.message || 'Internal server error' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
