import { chromium } from '/root/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';

async function main() {
  const browser = await chromium.launch({
    headless: true,
    executablePath: '/ms-playwright/chromium-1260/chrome-linux64/chrome',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  const page = await browser.newPage();
  const consoleErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    consoleErrors.push(err.message);
  });

  console.log('--- TEST 1: Load App & First Launch ---');
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);

  const bizInput = await page.$('input[type="text"]');
  if (bizInput) {
    await bizInput.fill('Bismillah Super Store');
    await page.click('button[type="submit"]');
    await page.waitForTimeout(1000);
  }

  console.log('--- TEST 2: Part D - Home Action Cards Grid in All 4 Languages ---');
  // Check Urdu cards
  const urduCards = await page.$$eval('.grid-cols-3 button', (els) => els.map((e) => e.innerText.trim()));
  console.log('Urdu action cards:', urduCards);
  if (!urduCards.some((c) => c.includes('نیا بل')) || !urduCards.some((c) => c.includes('نیا گاہک'))) {
    throw new Error('Urdu action cards missing!');
  }

  // Switch to English
  console.log('Switching to English...');
  await page.click('button:has-text("EN")');
  await page.waitForTimeout(500);

  const enCards = await page.$$eval('.grid-cols-3 button', (els) => els.map((e) => e.innerText.trim()));
  console.log('English action cards:', enCards);
  const expectedEn = ['New Bill', 'Add Customer', 'Calculator', 'Suppliers', 'Wallet', 'Reports'];
  for (const exp of expectedEn) {
    if (!enCards.some((c) => c.includes(exp))) {
      throw new Error(`English action card missing: ${exp}`);
    }
  }

  // Switch to Roman
  await page.click('button:has-text("Roman")');
  await page.waitForTimeout(300);
  const romanCards = await page.$$eval('.grid-cols-3 button', (els) => els.map((e) => e.innerText.trim()));
  console.log('Roman action cards:', romanCards);

  // Switch to Pashto
  await page.click('button:has-text("پښتو")');
  await page.waitForTimeout(300);
  const psCards = await page.$$eval('.grid-cols-3 button', (els) => els.map((e) => e.innerText.trim()));
  console.log('Pashto action cards:', psCards);

  // Switch back to English for remaining tests
  await page.click('button:has-text("EN")');
  await page.waitForTimeout(300);

  console.log('--- TEST 3: Keyboard Shortcuts (H, C, S, W, K, P) ---');
  // K -> Calculator
  await page.keyboard.press('KeyK');
  await page.waitForTimeout(300);
  console.log('URL after K:', page.url());
  if (!page.url().includes('calculator')) throw new Error('KeyK failed to open Calculator');

  // W -> Wallet
  await page.keyboard.press('KeyW');
  await page.waitForTimeout(300);
  console.log('URL after W:', page.url());
  if (!page.url().includes('wallet')) throw new Error('KeyW failed to open Wallet');

  // S -> Suppliers
  await page.keyboard.press('KeyS');
  await page.waitForTimeout(300);
  console.log('URL after S:', page.url());
  if (!page.url().includes('suppliers')) throw new Error('KeyS failed to open Suppliers');

  // P -> Reports
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(300);
  console.log('URL after P:', page.url());
  if (!page.url().includes('reports')) throw new Error('KeyP failed to open Reports');

  // C -> Customers
  await page.keyboard.press('KeyC');
  await page.waitForTimeout(300);
  console.log('URL after C:', page.url());
  if (!page.url().includes('customers')) throw new Error('KeyC failed to open Customers');

  console.log('--- TEST 4: Create Customer & Check Part B Due Date Window ---');
  // Add Customer
  await page.click('button:has-text("+ Add Customer"), button:has-text("Add Customer")');
  const nameInp = await page.$('input[data-field="customer-name"]');
  await nameInp.fill('Zubair Khan');
  const phoneInp = await page.$('input[type="tel"]');
  await phoneInp.fill('03129876543');
  await page.click('button[type="submit"]:has-text("Save")');
  await page.waitForTimeout(800);

  // Open Zubair Khan
  await page.click('text="Zubair Khan"');
  await page.waitForTimeout(600);

  // Part B: Test Udhaar Due Date Window
  console.log('Testing Part B: Due Date Window for Udhaar...');
  const setDueBtn = await page.$('button:has-text("Set Due Date")');
  if (setDueBtn) {
    await setDueBtn.click();
    await page.waitForTimeout(500);

    const dialog = await page.$('[role="dialog"]');
    const dialogText = await dialog.innerText();
    console.log('Due date dialog text:', dialogText);

    if (!dialogText.includes('Payment due date')) {
      throw new Error('Due date window title does not say "Payment due date"');
    }
    if (dialogText.includes('Installment Plan') || dialogText.includes('Monthly Installment')) {
      throw new Error('Due date window contains installment wording for Udhaar!');
    }
    // Close dialog
    await page.click('[role="dialog"] button:has-text("Cancel")');
    await page.waitForTimeout(400);
  }

  console.log('--- TEST 5: Part C - Add Items suggestions & Part A - Full Bill Edit ---');
  // Add First Bill with item "Canola Oil 1L", Qty 3, Price 550
  await page.click('button:has-text("I GAVE")');
  await page.waitForTimeout(500);

  // Select Udhaar mode
  await page.click('button:has-text("Udhaar")');
  await page.waitForTimeout(200);

  // Open Add Items
  await page.click('button:has-text("Add Items")');
  await page.waitForTimeout(500);

  const itmName = await page.$('input[aria-label="Item name"]');
  await itmName.fill('Canola Oil 1L');

  // Click qty and price boxes inside AddItemsSheet (z-[70])
  const calcFields = await page.$$('div.z-\\[70\\] [data-calc-field="true"]');
  await calcFields[0].click({ force: true });
  await page.waitForTimeout(200);
  await page.keyboard.press('Backspace');
  await page.keyboard.type('3');

  await calcFields[1].click({ force: true });
  await page.waitForTimeout(200);
  await page.keyboard.type('550');

  // Use Total: 3 * 550 = 1650
  await page.click('button:has-text("Use total as amount")');
  await page.waitForTimeout(400);

  const dismissReceiptIfOpen = async () => {
    await page.waitForTimeout(600);
    const doneBtn = await page.$('button:has-text("Done")');
    if (doneBtn) {
      await doneBtn.click();
      await page.waitForTimeout(600);
    }
  };

  // Save the bill
  await page.click('button:has-text("Save")');
  await page.waitForTimeout(1000);
  await dismissReceiptIfOpen();

  console.log('Bill 1 saved. Total balance should be Rs. 1,650');
  const balText = await page.innerText('body');
  if (!balText.includes('1,650')) throw new Error('Expected balance 1,650 not found');

  // Now test Part C suggestion by starting a second bill
  console.log('Testing Part C item suggestion on second bill...');
  await page.click('button:has-text("I GAVE")');
  await page.waitForTimeout(500);
  await page.click('button:has-text("Add Items")');
  await page.waitForTimeout(500);

  const itmName2 = await page.$('input[aria-label="Item name"]');
  await itmName2.fill('Canola');
  await page.waitForTimeout(500);

  const sugBox = await page.$('[role="listbox"]');
  if (!sugBox) throw new Error('Item suggestion listbox did not appear!');
  const sugText = await sugBox.innerText();
  console.log('Suggestion popup text:', sugText);
  if (!sugText.includes('Canola Oil 1L') || !sugText.includes('550')) {
    throw new Error('Suggestion does not show name or last price!');
  }

  // Click suggestion to auto-fill
  await page.click('[role="listbox"] button');
  await page.waitForTimeout(300);

  // Also test typing a brand new name (no stock counting, new names allowed)
  await itmName2.fill('Fresh Milk 1L');
  await page.waitForTimeout(200);

  // Cancel second bill using Escape
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  const discard1 = await page.$('button:has-text("Discard")');
  if (discard1) await discard1.click();
  await page.waitForTimeout(400);

  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  const discard2 = await page.$('button:has-text("Discard")');
  if (discard2) await discard2.click();
  await page.waitForTimeout(600);

  console.log('--- TEST 6: Part A - Full Bill Edit (add/remove items, change price/date) ---');
  // Open the ledger row
  await page.click('button[data-testid="ledger-row"]');
  await page.waitForTimeout(500);

  // Click Edit in details dialog
  await page.click('[role="dialog"] button:has-text("Edit")');
  await page.waitForTimeout(800);

  // Verify sale type is locked
  const udhaarBtn = await page.$('button:has-text("Udhaar")');
  const isLocked = await udhaarBtn.getAttribute('aria-disabled');
  console.log('Sale type locked:', isLocked === 'true');
  if (isLocked !== 'true') throw new Error('Sale type is not locked in edit mode!');

  // Open Items in Edit Mode
  await page.click('button:has-text("Add Items")');
  await page.waitForTimeout(500);

  // Add another item
  await page.click('button:has-text("Add another item")');
  await page.waitForTimeout(300);

  const allNames = await page.$$('input[aria-label="Item name"]');
  await allNames[1].fill('Sugar 1kg');

  // Set price for Sugar to 150
  const allFields = await page.$$('div.z-\\[70\\] [data-calc-field="true"]');
  await allFields[3].click({ force: true });
  await page.waitForTimeout(200);
  await page.keyboard.type('150');

  // Change Qty for first item from 3 to 2
  await allFields[0].click({ force: true });
  await page.waitForTimeout(200);
  await page.keyboard.press('Backspace');
  await page.keyboard.type('2');

  // New items total: 2 * 550 + 1 * 150 = 1100 + 150 = 1250
  // Save Items with new total
  await page.click('button:has-text("Use total as amount")');
  await page.waitForTimeout(400);

  // Change date of sale
  const dateInput = await page.$('input[type="date"]');
  if (dateInput) {
    await dateInput.fill('2026-12-25');
  }

  // Save the edited bill
  await page.click('button:has-text("Save")');
  await page.waitForTimeout(1000);
  await dismissReceiptIfOpen();

  console.log('Edited bill saved. Verifying new balance is Rs. 1,250...');
  const afterEditContent = await page.innerText('body');
  if (!afterEditContent.includes('1,250')) {
    throw new Error('New balance 1,250 not reflected after edit!');
  }

  console.log('--- TEST 7: Edit After Partial Payment ---');
  // Record partial payment of Rs. 250 (I GOT)
  await page.click('button:has-text("I GOT")');
  await page.waitForTimeout(500);
  await page.keyboard.type('250');
  await page.click('button:has-text("Save")');
  await page.waitForTimeout(1000);
  await dismissReceiptIfOpen();

  const afterGotContent = await page.innerText('body');
  console.log('Balance after partial payment of 250 (should be 1,000):', afterGotContent.includes('1,000'));
  if (!afterGotContent.includes('1,000')) throw new Error('Expected remaining balance 1,000 after partial payment');

  // Now edit the original bill again: remove Sugar, so total becomes 1100
  const allLedgerRows = await page.$$('button[data-testid="ledger-row"]');
  for (let i = 0; i < allLedgerRows.length; i++) {
    console.log(`Row ${i}:`, (await allLedgerRows[i].innerText()).replace(/\n/g, ' '));
  }
  // Click the row that has Gave / sale (the 1250 bill)
  let saleRowIdx = 0;
  for (let i = 0; i < allLedgerRows.length; i++) {
    const rowText = await allLedgerRows[i].innerText();
    if (rowText.includes('1,250') || rowText.includes('1250')) {
      saleRowIdx = i;
      break;
    }
  }
  console.log(`Clicking sale row at index ${saleRowIdx}`);
  await allLedgerRows[saleRowIdx].click();
  await page.waitForTimeout(500);
  await page.click('[role="dialog"] button:has-text("Edit")');
  await page.waitForTimeout(800);

  await page.click('button:has-text("Add Items")');
  await page.waitForTimeout(500);

  // Remove the second item (Sugar)
  const removeButtons = await page.$$('div.z-\\[70\\] button:has(svg.lucide-trash-2)');
  console.log(`Found ${removeButtons.length} trash buttons in AddItemsSheet`);
  if (removeButtons.length > 1) {
    await removeButtons[1].click();
    await page.waitForTimeout(300);
  }

  // Use Total (Rs. 1,100)
  await page.click('button:has-text("Use total as amount")');
  await page.waitForTimeout(400);

  // Save
  await page.click('button:has-text("Save")');
  await page.waitForTimeout(1000);
  await dismissReceiptIfOpen();

  // Customer balance should now be: 1100 (bill) - 250 (payment) = 850
  const afterSecondEdit = await page.innerText('body');
  console.log('Balance after editing bill with partial payment (should be 850):', afterSecondEdit.includes('850'));
  console.log('Relevant text after second edit:\n', afterSecondEdit.slice(0, 800));
  if (!afterSecondEdit.includes('850')) throw new Error('Expected balance 850 after bill edit with existing payment');

  console.log('--- TEST 8: Cash Bill Edit & Wallet Link ---');
  // Go Home, open Cash Customer
  await page.keyboard.press('KeyH');
  await page.waitForTimeout(500);

  // Check Wallet initial balance
  await page.keyboard.press('KeyW');
  await page.waitForTimeout(500);
  const initialWalletText = await page.innerText('body');
  console.log('Initial wallet screen loaded.');

  // Go to Customers -> Cash Customer
  await page.keyboard.press('KeyC');
  await page.waitForTimeout(500);
  await page.click('text=/Cash customer/i');
  await page.waitForTimeout(500);

  // Add a Cash Bill of Rs. 400
  await page.click('button:has-text("I GAVE")');
  await page.waitForTimeout(500);
  await page.keyboard.type('400');
  await page.click('button:has-text("Save")');
  await page.waitForTimeout(1000);
  await dismissReceiptIfOpen();

  // Check Wallet balance increased by 400
  await page.keyboard.press('KeyW');
  await page.waitForTimeout(500);
  const walletWith400 = await page.innerText('body');
  console.log('Wallet contains 400:', walletWith400.includes('400'));
  if (!walletWith400.includes('400')) throw new Error('Wallet did not receive cash sale');

  // Now edit the Cash Bill from 400 to 600
  await page.keyboard.press('KeyC');
  await page.waitForTimeout(500);
  await page.click('text=/Cash customer/i');
  await page.waitForTimeout(500);

  await page.click('button[data-testid="ledger-row"]');
  await page.waitForTimeout(500);
  await page.click('[role="dialog"] button:has-text("Edit")');
  await page.waitForTimeout(800);

  // Change amount to 600
  const amtBox = await page.$('div.z-50 [data-calc-field="true"]');
  await amtBox.click({ force: true });
  await page.waitForTimeout(200);
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  await page.keyboard.type('600');

  await page.click('button:has-text("Save")');
  await page.waitForTimeout(1000);
  await dismissReceiptIfOpen();

  // Check Wallet updated to 600
  await page.keyboard.press('KeyW');
  await page.waitForTimeout(500);
  const walletWith600 = await page.innerText('body');
  console.log('Wallet updated to 600:', walletWith600.includes('600'));
  if (!walletWith600.includes('600')) throw new Error('Wallet entry did not update to 600 after cash bill edit');

  console.log('--- TEST 9: Console Error Verification ---');
  console.log('Total console errors recorded:', consoleErrors.length);
  if (consoleErrors.length > 0) {
    console.error('Console errors:', consoleErrors);
    throw new Error('Encountered console errors during run!');
  }

  await browser.close();
  console.log('>>> ALL VERIFICATION TESTS PASSED SUCCESSFULLY! <<<');
}

main().catch((err) => {
  console.error('Test run failed:', err);
  process.exit(1);
});
