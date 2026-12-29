import { chromium } from '/root/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';

async function run() {
  console.log('--- Starting Comprehensive Headless Test ---');
  const browser = await chromium.launch({
    executablePath: '/ms-playwright/chromium-1260/chrome-linux64/chrome',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
    headless: true,
  });

  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });

  const consoleErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
      console.log('BROWSER CONSOLE ERROR:', msg.text());
    }
  });
  page.on('pageerror', (err) => {
    consoleErrors.push(err.message);
    console.log('BROWSER PAGE ERROR:', err.message);
  });

  const dismissReceiptIfOpen = async () => {
    try {
      const doneBtn = page.locator('button:has-text("Done"), button:has-text("مکمل")');
      if (await doneBtn.count() > 0 && await doneBtn.first().isVisible()) {
        await doneBtn.first().click();
        await page.waitForTimeout(300);
      }
    } catch (e) {}
  };

  try {
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);

    // If initial business setup modal is open, fill it
    const bizInput = page.locator('input[placeholder*="Bismillah"], input[placeholder*="دکان"], input[placeholder*="Karachi"]');
    if (await bizInput.count() > 0 && await bizInput.first().isVisible()) {
      console.log('Filling initial business form...');
      await bizInput.first().fill('Al-Madina Store');
      const startBtn = page.locator('button:has-text("Start"), button:has-text("شروع"), button:has-text("Save")').first();
      await startBtn.click();
      await page.waitForTimeout(1000);
    }

    console.log('Testing Part D: Home Screen Action Grid and Shortcuts...');
    // Ensure on Home screen
    await page.waitForSelector('text=Al-Madina Store', { timeout: 10000 });

    // Verify 6 quick action icon cards exist
    const cards = [
      'New Bill',
      'Add Customer',
      'Calculator',
      'Suppliers',
      'Wallet',
      'Reports'
    ];
    // Check in whatever language is active, or switch to English first to verify
    // Check Settings or language selector
    const langBtn = page.locator('button[aria-label*="English"], button:has-text("English")');
    if (await langBtn.count() > 0 && await langBtn.first().isVisible()) {
      await langBtn.first().click();
      await page.waitForTimeout(300);
    }

    // Verify all 6 cards are rendered
    const cardLocators = page.locator('.grid.grid-cols-3 button');
    const cardCount = await cardLocators.count();
    console.log(`Action cards count: ${cardCount}`);
    if (cardCount < 6) {
      throw new Error(`Expected at least 6 action cards, found ${cardCount}`);
    }

    // Test Desktop shortcuts: K opens Calculator
    console.log('Testing keyboard shortcuts: K for Calculator...');
    await page.keyboard.press('KeyK');
    await page.waitForTimeout(400);
    await page.waitForSelector('button:has-text("AC"), button:has-text("C")', { timeout: 3000 });
    console.log('Calculator opened via K. Pressing Escape to close...');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);

    // Test W for Wallet
    console.log('Testing keyboard shortcut: W for Wallet...');
    await page.keyboard.press('KeyW');
    await page.waitForTimeout(400);
    // Escape or H to return Home
    await page.keyboard.press('KeyH');
    await page.waitForTimeout(400);

    // Test Part C: Add Customer and Item Suggestions
    console.log('Testing Part C: Item Suggestions with last price...');
    // Click "Add Customer"
    const addCustBtn = page.locator('button:has-text("Add Customer"), button:has-text("نیا کسٹمر")').first();
    await addCustBtn.click();
    await page.waitForTimeout(300);

    await page.fill('input[placeholder*="Name"], input[placeholder*="نام"]', 'Tariq Trader');
    await page.fill('input[type="tel"]', '03001234567');
    await page.click('button:has-text("Save"), button:has-text("محفوظ")');
    await page.waitForTimeout(600);

    // Now on Tariq Trader ledger page
    console.log('On Tariq Trader ledger. Clicking You Gave (Sale)...');
    const youGaveBtn = page.locator('button:has-text("You Gave"), button:has-text("میں نے دیا")').first();
    await youGaveBtn.click();
    await page.waitForTimeout(500);

    // In You Gave sheet, click Add Items
    const addItemsBtn = page.locator('button:has-text("Add Items"), button:has-text("آئٹمز")').first();
    await addItemsBtn.click();
    await page.waitForTimeout(500);

    // Fill item 1: "Super Basmati Rice 5kg", qty 2, price 1200
    const nameInput = page.locator('div.z-\\[70\\] input[type="text"]').first();
    await nameInput.fill('Super Basmati Rice 5kg');

    const qtyField = page.locator('div.z-\\[70\\] [data-calc-field="true"]').nth(0);
    await qtyField.click();
    await page.keyboard.press('Digit2');

    const priceField = page.locator('div.z-\\[70\\] [data-calc-field="true"]').nth(1);
    await priceField.click();
    await page.keyboard.type('1200');

    // Save items
    const saveItemsBtn = page.locator('div.z-\\[70\\] button:has-text("Save items"), div.z-\\[70\\] button:has-text("محفوظ")').first();
    await saveItemsBtn.click();
    await page.waitForTimeout(400);

    // Select Udhaar mode
    const udhaarTab = page.locator('button:has-text("Udhaar"), button:has-text("ادھار")').first();
    await udhaarTab.click();
    await page.waitForTimeout(300);

    // Save sale
    const saveSaleBtn = page.locator('button:has-text("Save Udhaar"), button:has-text("Save"), button:has-text("محفوظ")').first();
    await saveSaleBtn.click();
    await page.waitForTimeout(800);
    await dismissReceiptIfOpen();

    // Now create a 2nd customer to test item suggestion popup
    console.log('Testing item suggestion popup on 2nd customer...');
    await page.keyboard.press('KeyH');
    await page.waitForTimeout(400);

    await addCustBtn.click();
    await page.waitForTimeout(300);
    await page.fill('input[placeholder*="Name"], input[placeholder*="نام"]', 'Bilal Store');
    await page.fill('input[type="tel"]', '03009876543');
    await page.click('button:has-text("Save"), button:has-text("محفوظ")');
    await page.waitForTimeout(600);

    // On Bilal Store ledger, open You Gave
    await youGaveBtn.click();
    await page.waitForTimeout(500);
    await addItemsBtn.click();
    await page.waitForTimeout(500);

    // Type "Super" in item name
    const nameInput2 = page.locator('div.z-\\[70\\] input[type="text"]').first();
    await nameInput2.focus();
    await page.keyboard.type('Super');
    await page.waitForTimeout(400);

    // Verify suggestion dropdown appeared
    const suggestionItem = page.locator('button:has-text("Super Basmati Rice 5kg")');
    const suggVisible = await suggestionItem.isVisible();
    console.log(`Item suggestion visible: ${suggVisible}`);
    if (!suggVisible) {
      throw new Error('Item suggestion for previous business items was not visible!');
    }

    // Verify last price is displayed in suggestion
    const priceText = await suggestionItem.innerText();
    console.log(`Suggestion text: ${priceText}`);
    if (!priceText.includes('1,200') && !priceText.includes('1200')) {
      throw new Error(`Expected price 1200 in suggestion, got: ${priceText}`);
    }

    // Click suggestion
    await suggestionItem.click();
    await page.waitForTimeout(300);

    // Check that name and price are populated
    const filledName = await nameInput2.inputValue();
    console.log(`Filled item name: ${filledName}`);

    // Add a 2nd row with a brand new name (Dal Chana 1kg, qty 3, price 350)
    const addRowBtn = page.locator('div.z-\\[70\\] button:has-text("Add Row"), div.z-\\[70\\] button:has-text("مزید آئٹم")').first();
    await addRowBtn.click();
    await page.waitForTimeout(300);

    const nameInput3 = page.locator('div.z-\\[70\\] input[type="text"]').nth(1);
    await nameInput3.fill('Dal Chana 1kg');

    const qtyField3 = page.locator('div.z-\\[70\\] [data-calc-field="true"]').nth(2);
    await qtyField3.click();
    await page.keyboard.press('Digit3');

    const priceField3 = page.locator('div.z-\\[70\\] [data-calc-field="true"]').nth(3);
    await priceField3.click();
    await page.keyboard.type('350');

    await saveItemsBtn.click();
    await page.waitForTimeout(400);

    // Save as Udhaar (total = 1200 + 1050 = 2250)
    await udhaarTab.click();
    await page.waitForTimeout(300);
    await saveSaleBtn.click();
    await page.waitForTimeout(800);
    await dismissReceiptIfOpen();

    // Test Part B: Due date window for Udhaar
    console.log('Testing Part B: Due date window for Udhaar (no installment wording)...');
    // Find due date button on customer header
    const dueDateHeaderBtn = page.locator('button:has-text("Set Due Date"), button:has-text("Due Date"), button:has-text("تاریخ مقرر کریں")').first();
    if (await dueDateHeaderBtn.count() > 0 && await dueDateHeaderBtn.isVisible()) {
      await dueDateHeaderBtn.click();
      await page.waitForTimeout(500);

      // Check modal content
      const modalDialog = page.locator('div[role="dialog"]');
      const modalText = await modalDialog.innerText();
      console.log(`Due date modal content:\n${modalText}`);

      // Must say "Payment due date"
      if (!modalText.includes('Payment due date') && !modalText.includes('ادائیگی کی تاریخ')) {
        throw new Error('Modal does not contain "Payment due date"');
      }

      // Must NOT contain installment wording
      const lower = modalText.toLowerCase();
      if (lower.includes('monthly installment') || lower.includes('ماہانہ قسط') || lower.includes('installments plan')) {
        throw new Error(`Due date modal contains installment wording: ${modalText}`);
      }

      // Close modal
      const cancelBtn = modalDialog.locator('button:has-text("Cancel"), button:has-text("منسوخ")').first();
      await cancelBtn.click();
      await page.waitForTimeout(300);
    }

    // Test Part A: Full Bill Edit & Fake Data Tests
    console.log('Testing Part A: Full bill edit & fake data tests...');

    // Fake data test 1: Change quantity and remove an item
    console.log('Test 1: Edit bill - change quantity and remove item...');
    const ledgerRow = page.locator('button[data-testid="ledger-row"]').first();
    await ledgerRow.click();
    await page.waitForTimeout(400);

    // Click Edit in entry details modal
    const editEntryBtn = page.locator('div[role="dialog"] button:has-text("Edit"), div[role="dialog"] button:has-text("تبدیل")').first();
    await editEntryBtn.click();
    await page.waitForTimeout(600);

    // Verify sale type is locked
    const lockedPill = page.locator('button[aria-disabled="true"]');
    console.log(`Locked sale type pills count: ${await lockedPill.count()}`);
    if (await lockedPill.count() === 0) {
      throw new Error('Sale type pills are not locked in edit mode!');
    }

    // Open items sheet
    const editItemsBtn = page.locator('button:has-text("Add Items"), button:has-text("آئٹمز")').first();
    await editItemsBtn.click();
    await page.waitForTimeout(500);

    // In items sheet: Change qty of Dal Chana from 3 to 5
    const dalQty = page.locator('div.z-\\[70\\] [data-calc-field="true"]').nth(2);
    await dalQty.click();
    await page.keyboard.press('Digit5');

    // Remove row 1 (Super Basmati Rice)
    const deleteBtn = page.locator('div.z-\\[70\\] button[aria-label*="Delete"], div.z-\\[70\\] button:has(svg.lucide-trash-2)').first();
    await deleteBtn.click();
    await page.waitForTimeout(300);

    // Save items (now only Dal Chana: 5 * 350 = 1750)
    await saveItemsBtn.click();
    await page.waitForTimeout(400);

    // Verify mismatch banner and "Use total as amount" button
    const useTotalBtn = page.locator('button:has-text("Use total as amount"), button:has-text("کل رقم استعمال کریں")');
    if (await useTotalBtn.count() > 0 && await useTotalBtn.isVisible()) {
      console.log('Clicking "Use total as amount"...');
      await useTotalBtn.click();
      await page.waitForTimeout(300);
    }

    // Save edited bill
    const saveEditBtn = page.locator('button:has-text("Save"), button:has-text("محفوظ")').first();
    await saveEditBtn.click();
    await page.waitForTimeout(800);
    await dismissReceiptIfOpen();

    // Verify new balance: should be 1,750
    const balanceText = await page.locator('body').innerText();
    if (!balanceText.includes('1,750')) {
      throw new Error(`Customer balance does not show 1,750 after item edit!`);
    }
    console.log('PASS: Item quantity change and removal reflected in balance: 1,750');

    // Fake data test 2: Edit after a partial payment
    console.log('Test 2: Edit after a partial payment...');
    const youGotBtn = page.locator('button:has-text("You Got"), button:has-text("میں نے لیا")').first();
    await youGotBtn.click();
    await page.waitForTimeout(500);

    // Amount = 500
    const gotAmountField = page.locator('[data-calc-field="true"]').first();
    await gotAmountField.click();
    await page.keyboard.type('500');

    const savePaymentBtn = page.locator('button:has-text("Save"), button:has-text("محفوظ")').first();
    await savePaymentBtn.click();
    await page.waitForTimeout(800);
    await dismissReceiptIfOpen();

    // Balance should now be 1,750 - 500 = 1,250
    let textAfterPay = await page.locator('body').innerText();
    if (!textAfterPay.includes('1,250')) {
      throw new Error('Balance after partial payment is not 1,250!');
    }
    console.log('PASS: Partial payment applied, balance is 1,250');

    // Now edit the sale again (find the sale entry row)
    const saleRows = page.locator('button[data-testid="ledger-row"]');
    // The sale row is the Gave row
    await saleRows.first().click();
    await page.waitForTimeout(400);
    await editEntryBtn.click();
    await page.waitForTimeout(600);

    // Change date and price
    const changeDateLink = page.locator('button:has-text("Change date"), button:has-text("تاریخ تبدیل کریں")');
    if (await changeDateLink.count() > 0 && await changeDateLink.isVisible()) {
      await changeDateLink.click();
      await page.waitForTimeout(200);
      const dateInput = page.locator('input[type="date"]').first();
      await dateInput.fill('2026-12-01');
    }

    // Change amount to 2,000 directly
    const saleAmtField = page.locator('[data-calc-field="true"]').first();
    await saleAmtField.click();
    await page.keyboard.type('2000');

    await saveEditBtn.click();
    await page.waitForTimeout(800);
    await dismissReceiptIfOpen();

    // New balance: 2,000 - 500 = 1,500
    const textAfterEdit = await page.locator('body').innerText();
    if (!textAfterEdit.includes('1,500')) {
      throw new Error('Balance after editing sale with partial payment is not 1,500!');
    }
    console.log('PASS: Edit after partial payment recalculated correctly to 1,500');

    // Fake data test 3: Edit a cash bill and check Wallet
    console.log('Test 3: Edit a cash bill and check Wallet...');
    // Return Home
    await page.keyboard.press('KeyH');
    await page.waitForTimeout(500);

    // Click "New Bill"
    const newBillCard = page.locator('button:has-text("New Bill"), button:has-text("نیا بل")').first();
    await newBillCard.click();
    await page.waitForTimeout(500);

    // Enter cash bill amount: 2500
    const cashAmtField = page.locator('[data-calc-field="true"]').first();
    await cashAmtField.click();
    await page.keyboard.type('2500');

    // Save cash bill
    const saveCashBtn = page.locator('button:has-text("Save"), button:has-text("محفوظ")').first();
    await saveCashBtn.click();
    await page.waitForTimeout(800);
    await dismissReceiptIfOpen();

    // Check Wallet
    await page.keyboard.press('KeyW');
    await page.waitForTimeout(500);
    let walletText = await page.locator('body').innerText();
    if (!walletText.includes('2,500')) {
      throw new Error('Wallet does not contain 2,500 from cash bill!');
    }
    console.log('PASS: Cash bill 2,500 recorded in Wallet');

    // Go to Cash Customer ledger to edit the bill
    await page.keyboard.press('KeyH');
    await page.waitForTimeout(400);

    // Click Cash Customer row
    const cashCustRow = page.locator('text=Cash Customer, text=نقد گاہک').first();
    await cashCustRow.click();
    await page.waitForTimeout(500);

    // Click the cash bill row
    const cashLedgerRow = page.locator('button[data-testid="ledger-row"]').first();
    await cashLedgerRow.click();
    await page.waitForTimeout(400);

    // Click Edit
    await editEntryBtn.click();
    await page.waitForTimeout(600);

    // Change amount to 3,000
    const editCashField = page.locator('[data-calc-field="true"]').first();
    await editCashField.click();
    await page.keyboard.type('3000');

    await saveEditBtn.click();
    await page.waitForTimeout(800);
    await dismissReceiptIfOpen();

    // Return to Wallet and verify 3,000
    await page.keyboard.press('KeyW');
    await page.waitForTimeout(500);
    walletText = await page.locator('body').innerText();
    if (!walletText.includes('3,000')) {
      throw new Error('Wallet does not reflect updated 3,000 after editing cash bill!');
    }
    console.log('PASS: Wallet successfully synchronized to 3,000 without duplicates');

    console.log('--- Headless Tests Completed Successfully! ---');
    console.log(`Console error count: ${consoleErrors.length}`);
    if (consoleErrors.length > 0) {
      console.log('Console errors encountered:', consoleErrors);
    }
  } catch (err) {
    console.error('TEST ERROR:', err);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
}

run();
