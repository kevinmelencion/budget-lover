import sql from '../../../lib/db.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function DELETE({ params }) {
  try {
    const { id } = params || {};

    if (!id || typeof id !== 'string' || !UUID_REGEX.test(id.trim())) {
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid or missing transaction ID' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const transactionId = id.trim();

    const result = await sql`
      DELETE FROM transactions
      WHERE id = ${transactionId}
      RETURNING id
    `;

    if (result.length === 0) {
      return new Response(
        JSON.stringify({ success: false, error: 'Transaction not found' }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ success: true, message: 'Transaction deleted' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('Error deleting transaction:', err);
    return new Response(
      JSON.stringify({ success: false, error: err.message || 'Internal server error' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

export async function PATCH({ params, request }) {
  try {
    const { id } = params || {};

    if (!id || typeof id !== 'string' || !UUID_REGEX.test(id.trim())) {
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid or missing transaction ID' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid JSON payload' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const { amount, type, category_id, transaction_date, note } = body || {};

    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      return new Response(
        JSON.stringify({ success: false, error: 'Amount must be a valid positive number' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const amount_cents = Math.round(parsedAmount * 100);
    if (!Number.isSafeInteger(amount_cents) || amount_cents <= 0) {
      return new Response(
        JSON.stringify({ success: false, error: 'Invalid amount value' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (type !== 'INCOME' && type !== 'EXPENSE') {
      return new Response(
        JSON.stringify({ success: false, error: "Type must be either 'INCOME' or 'EXPENSE'" }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (!category_id || typeof category_id !== 'string' || category_id.trim() === '') {
      return new Response(
        JSON.stringify({ success: false, error: 'Category is required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (!transaction_date || typeof transaction_date !== 'string' || transaction_date.trim() === '') {
      return new Response(
        JSON.stringify({ success: false, error: 'Transaction date is required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const transactionId = id.trim();
    const trimmedNote = typeof note === 'string' && note.trim().length > 0 ? note.trim() : null;

    const result = await sql`
      UPDATE transactions
      SET
        amount_cents = ${amount_cents},
        type = ${type}::transaction_type,
        category_id = ${category_id.trim()},
        transaction_date = ${transaction_date.trim()},
        note = ${trimmedNote},
        updated_at = NOW()
      WHERE id = ${transactionId}
      RETURNING *
    `;

    if (result.length === 0) {
      return new Response(
        JSON.stringify({ success: false, error: 'Transaction not found' }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ success: true, transaction: result[0] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('Error updating transaction:', err);
    return new Response(
      JSON.stringify({ success: false, error: err.message || 'Internal server error' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
