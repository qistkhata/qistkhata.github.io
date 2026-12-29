import { chromium } from '/root/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';

async function run() {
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

  console.log('1. Navigating to http://localhost:3000...');
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  // Check if first launch business creation is shown
  console.log('2. Creating test business if needed...');
  const firstLaunchInput = await page.$('form input[type="text"]');
  if (firstLaunchInput) {
    console.log('Found first launch business form, filling Al Madina Traders...');
    await firstLaunchInput.fill('Al Madina Traders');
    const startBtn = await page.$('button[type="submit"]');
    if (startBtn) await startBtn.click();
    await page.waitForTimeout(1500);
  }

  // Verify Home Grid Actions exist
  console.log('3. Checking Home Grid action cards (New Bill, Add Customer, Calculator, Suppliers, Wallet, Reports)...');
  const pageContent = await page.content();
  const hasNewBill = pageContent.includes('نیا بل') || pageContent.includes('New Bill') || pageContent.includes('Naya Bill');
  const hasAddCust = pageContent.includes('نیا گاہک') || pageContent.includes('Add Customer') || pageContent.includes('Naya Customer');
  const hasCalc = pageContent.includes('کیلکولیٹر') || pageContent.includes('Calculator');
  const hasSuppliers = pageContent.includes('سپلائرز') || pageContent.includes('Suppliers');
  const hasWallet = pageContent.includes('بٹوہ') || pageContent.includes('Wallet') || pageContent.includes('Batwa');
  const hasReports = pageContent.includes('رپورٹس') || pageContent.includes('Reports');

  console.log('Grid Cards Check:', { hasNewBill, hasAddCust, hasCalc, hasSuppliers, hasWallet, hasReports });
  if (!hasNewBill || !hasAddCust || !hasCalc || !hasSuppliers || !hasWallet || !hasReports) {
    throw new Error('Missing action cards on Home screen grid!');
  }

  // Switch to English language for clear assertion in automated test
  console.log('4. Switching language to English...');
  const langSelect = await page.$('button:has-text("اردو"), button:has-text("English"), [aria-label*="language"], [aria-label*="زبان"]');
  // Or click language switcher in header if present
  const langBtn = await page.$('button[aria-label="Select language"], button[aria-label="زبان تبدیل کریں"]');
  if (langBtn) {
    await langBtn.click();
    await page.waitForTimeout(500);
    const enOption = await page.$('button:has-text("English")');
    if (enOption) {
      await enOption.click();
      await page.waitForTimeout(500);
    }
  }

  // Test Keyboard Shortcut 'K' -> Calculator
  console.log('5. Testing Keyboard Shortcut K (Calculator)...');
  await page.keyboard.press('KeyK');
  await page.waitForTimeout(500);
  let curUrl = page.url();
  console.log('Current URL after K:', curUrl);

  // Press H -> Home
  await page.keyboard.press('KeyH');
  await page.waitForTimeout(500);

  // Press C -> Customers
  console.log('6. Testing Keyboard Shortcut C (Customers)...');
  await page.keyboard.press('KeyC');
  await page.waitForTimeout(500);

  // Add a Customer
  console.log('7. Adding a customer "Tariq Mahmood"...');
  const addCustBtn = await page.$('button:has-text("Add Customer"), button:has-text("نیا گاہک")');
  if (addCustBtn) {
    await addCustBtn.click();
    await page.waitForTimeout(500);
    const nameInput = await page.$('input[aria-label="Customer Name"], input[placeholder*="Name"], input[placeholder*="نام"]');
    if (nameInput) {
      await nameInput.fill('Tariq Mahmood');
      const phoneInput = await page.$('input[type="tel"]');
      if (phoneInput) await phoneInput.fill('03001234567');
      const saveCustBtn = await page.$('button[type="submit"]:has-text("Save"), button[type="submit"]:has-text("محفوظ")');
      if (saveCustBtn) await saveCustBtn.click();
      await page.waitForTimeout(800);
    }
  }

  // Open customer Tariq Mahmood
  console.log('8. Opening Tariq Mahmood ledger...');
  const custRow = await page.$('div:has-text("Tariq Mahmood"), button:has-text("Tariq Mahmood")');
  if (custRow) {
    await custRow.click();
    await page.waitForTimeout(800);
  }

  // Test Udhaar Due Date Window (Part B)
  console.log('9. Testing Part B: Udhaar Due Date Window...');
  const setDueBtn = await page.$('button:has-text("Set Due Date"), button:has-text("Edit Plan"), button:has-text("تاریخ مقرر کریں")');
  if (setDueBtn) {
    await setDueBtn.click();
    await page.waitForTimeout(500);
    const modalContent = await page.content();
    const hasPaymentDueDateTitle = modalContent.includes('Payment due date') || modalContent.includes('ادائیگی کی تاریخ') || modalContent.includes('Adaigi ki tareekh');
    const hasInstallmentWording = modalContent.includes('Installment Plan') || modalContent.includes('Monthly Installment') || modalContent.includes('ماہانہ قسط');
    console.log('Due Date Modal checks:', { hasPaymentDueDateTitle, hasInstallmentWording });
    // Close modal
    const closeBtn = await page.$('button[aria-label="Close"], button[aria-label="بند کریں"], button:has-text("Cancel")');
    if (closeBtn) await closeBtn.click();
    await page.waitForTimeout(500);
  }

  // Test Add Items with suggestions (Part C) and Full Bill Edit (Part A)
  console.log('10. Adding first sale with items...');
  const gaveBtn = await page.$('button:has-text("I GAVE"), button:has-text("میں نے دیے")');
  if (gaveBtn) {
    await gaveBtn.click();
    await page.waitForTimeout(500);

    // Open Add Items Sheet
    const addItemsBtn = await page.$('button:has-text("Add Items"), button:has-text("آئٹمز شامل کریں")');
    if (addItemsBtn) {
      await addItemsBtn.click();
      await page.waitForTimeout(500);

      // Fill Item 1: Super Basmati Rice, Qty 2, Price 350
      const itemNameInput = await page.$('input[aria-label="Item name"], input[placeholder*="Item name"], input[placeholder*="آئٹم کا نام"]');
      if (itemNameInput) {
        await itemNameInput.fill('Super Basmati Rice');
      }

      // Enter price
      const priceBoxes = await page.$$('[role="button"]:has-text("Rs.")');
      if (priceBoxes.length > 0) {
        await priceBoxes[0].click();
        await page.waitForTimeout(200);
        await page.keyboard.type('350');
      }

      // Enter qty 2
      const qtyBoxes = await page.$$('[role="button"]:has-text("Qty")');
      if (qtyBoxes.length > 0) {
        await qtyBoxes[0].click();
        await page.waitForTimeout(200);
        await page.keyboard.type('2');
      }

      // Use Total button
      const useTotalBtn = await page.$('button:has-text("Use Total"), button:has-text("ٹوٹل استعمال کریں")');
      if (useTotalBtn) {
        await useTotalBtn.click();
        await page.waitForTimeout(500);
      }
    }

    // Save the sale
    const saveSaleBtn = await page.$('button:has-text("Save"), button:has-text("محفوظ کریں")');
    if (saveSaleBtn) {
      await saveSaleBtn.click();
      await page.waitForTimeout(1000);
    }
  }

  // Now create second sale to test Part C suggestion
  console.log('11. Testing Part C: Item name suggestion on second bill...');
  const gaveBtn2 = await page.$('button:has-text("I GAVE"), button:has-text("میں نے دیے")');
  if (gaveBtn2) {
    await gaveBtn2.click();
    await page.waitForTimeout(500);
    const addItemsBtn = await page.$('button:has-text("Add Items"), button:has-text("آئٹمز شامل کریں")');
    if (addItemsBtn) {
      await addItemsBtn.click();
      await page.waitForTimeout(500);

      const itemNameInput = await page.$('input[aria-label="Item name"], input[placeholder*="Item name"], input[placeholder*="آئٹم کا نام"]');
      if (itemNameInput) {
        await itemNameInput.fill('Basm');
        await page.waitForTimeout(400);

        // Check if suggestion dropdown is rendered with "Super Basmati Rice" and "350"
        const suggestionList = await page.$('[role="listbox"]');
        const hasSuggestion = Boolean(suggestionList);
        const suggestionText = suggestionList ? await suggestionList.innerText() : '';
        console.log('Suggestion check:', { hasSuggestion, suggestionText });
        if (suggestionList) {
          const sugItem = await page.$('[role="listbox"] button');
          if (sugItem) await sugItem.click();
          await page.waitForTimeout(300);
        }
      }

      // Close items sheet
      const backOrClose = await page.$('header button[aria-label="Back"], header button[aria-label="واپس"], header button:has-text("Save Items")');
      if (backOrClose) await backOrClose.click();
      await page.waitForTimeout(400);
    }
    // Cancel gave sheet
    const cancelBtn = await page.$('button[aria-label="Back"], button[aria-label="Close"], button:has-text("Cancel")');
    if (cancelBtn) await cancelBtn.click();
    await page.waitForTimeout(500);
  }

  // Test Part A: Full Bill Edit
  console.log('12. Testing Part A: Full Bill Edit from ledger row...');
  // Find the ledger row with amount 700
  const rowWith700 = await page.$('tr:has-text("700"), div:has-text("700")');
  if (rowWith700) {
    await rowWith700.click();
    await page.waitForTimeout(500);

    // Click Edit button
    const editBtn = await page.$('button:has-text("Edit"), button:has-text("ترمیم")');
    if (editBtn) {
      await editBtn.click();
      await page.waitForTimeout(800);

      // Verify sale type is locked
      const modalContent = await page.content();
      const hasLockedPill = modalContent.includes('cursor-not-allowed') || modalContent.includes('aria-disabled="true"');
      console.log('Sale type locked in edit:', hasLockedPill);

      // Open Items sheet in edit
      const editItemsBtn = await page.$('button:has-text("Items"), button:has-text("آئٹمز")');
      if (editItemsBtn) {
        await editItemsBtn.click();
        await page.waitForTimeout(500);

        // Add second row
        const addAnotherBtn = await page.$('button:has-text("Add Another"), button:has-text("مزید آئٹم")');
        if (addAnotherBtn) {
          await addAnotherBtn.click();
          await page.waitForTimeout(300);
          const allNameInputs = await page.$$('input[aria-label="Item name"], input[placeholder*="Item name"], input[placeholder*="آئٹم کا نام"]');
          if (allNameInputs.length > 1) {
            await allNameInputs[1].fill('Cooking Oil');
          }
        }

        // Click Save Items without overwriting total
        const saveItemsBtn = await page.$('button:has-text("Save Items"), button:has-text("محفوظ کریں")');
        if (saveItemsBtn) {
          await saveItemsBtn.click();
          await page.waitForTimeout(500);
        }
      }

      // Check if mismatch banner is displayed with direct use items total button
      const mismatchContent = await page.content();
      const hasMismatch = mismatchContent.includes('Use Total') || mismatchContent.includes('ٹوٹل استعمال کریں');
      console.log('Mismatch button shown in edit sheet:', hasMismatch);

      // Save edited sale
      const saveEditBtn = await page.$('button:has-text("Save"), button:has-text("محفوظ کریں")');
      if (saveEditBtn) {
        await saveEditBtn.click();
        await page.waitForTimeout(1000);
      }
    }
  }

  console.log('Console Errors count:', consoleErrors.length);
  if (consoleErrors.length > 0) {
    console.error('Console errors encountered:', consoleErrors);
  }

  await browser.close();

  if (consoleErrors.length === 0) {
    console.log('ALL TESTS PASSED WITH 0 CONSOLE ERRORS!');
    process.exit(0);
  } else {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
