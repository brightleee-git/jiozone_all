// ============================================================
// ADD these keys into your existing translation files
// src/lib/i18n/en.ts   ← add creditKeys_en
// src/lib/i18n/zh.ts   ← add creditKeys_zh
// src/lib/i18n/ms.ts   ← add creditKeys_ms
// ============================================================

// ── en.ts ────────────────────────────────────────────────────
export const creditKeys_en = {
  creditAndPayout:            'Promotion Credits',
  creditBalanceDesc:          'Pre-fund your marketing budget. Credits are used to pay Referral Rewards and Service Fees when customers redeem coupons.',
  creditAddCredits:           'Add Credits',
  creditAddCreditsTitle:      'Add Promotion Credits',

  // How it works
  creditHowItWorks:           'Credits are deducted when a coupon is redeemed',
  creditReferralRewardNote:   'Referral Reward — 10% of purchase to the sharer',
  creditServiceFeeNote:       'Service Fee — 5% of purchase to the platform',

  // Warnings
  lowCreditWarning:           'Your Promotion Credits are running low. Add credits to keep coupon sharing active.',
  topUpNow:                   'Add credits now',

  // Bank transfer form
  creditBankTransferDetails:  'Bank Transfer Details',
  creditBankName:             'Bank',
  creditAccountName:          'Account name',
  creditAccountNo:            'Account no.',
  creditTopupAmount:          'Amount (MYR)',
  creditWillBeAdded:          'will be added as Promotion Credits',
  creditBankTransferRef:      'Bank Transfer Reference',
  creditBankTransferRefHint:  '(optional, speeds up approval)',
  creditUploadReceipt:        'Upload Transfer Receipt',
  creditClickToUpload:        'Click to upload receipt',
  creditUploading:            'Uploading…',
  creditSubmitRequest:        'Submit Request',
  creditSubmitting:           'Submitting…',
  creditReviewNote:           'Our team reviews requests within 1 business day.',
  creditMinAmount:            'Minimum is RM 10',

  // Status
  creditPendingReview:        'Pending review',
  creditApproved:             'Approved',
  creditRejected:             'Rejected',

  // History
  creditHistory:              'Credit History',
  creditNoCreditHistory:      'No credit history yet',
  creditCredits:              'credits',
  creditReceipt:              'Receipt',

  // Feedback
  creditRequestSubmitted:     (invoiceNo: string) =>
    `Request submitted — ${invoiceNo}. We'll review within 1 business day.`,
  creditUploadFailed:         'Upload failed. Please try again.',
  creditSubmitFailed:         'Submission failed. Please try again.',
}

// ── zh.ts ────────────────────────────────────────────────────
export const creditKeys_zh = {
  creditAndPayout:            '推广积分',
  creditBalanceDesc:          '预存您的营销预算。优惠券核销时，积分用于支付推荐奖励和服务费。',
  creditAddCredits:           '充值积分',
  creditAddCreditsTitle:      '充值推广积分',

  creditHowItWorks:           '优惠券核销时积分使用方式',
  creditReferralRewardNote:   '推荐奖励 — 消费金额的 10% 归分享者',
  creditServiceFeeNote:       '服务费 — 消费金额的 5% 归平台',

  lowCreditWarning:           '您的推广积分不足，请充值以保持优惠券分享功能正常运作。',
  topUpNow:                   '立即充值',

  creditBankTransferDetails:  '银行转账信息',
  creditBankName:             '银行',
  creditAccountName:          '账户名',
  creditAccountNo:            '账户号码',
  creditTopupAmount:          '金额 (MYR)',
  creditWillBeAdded:          '将作为推广积分到账',
  creditBankTransferRef:      '银行转账参考号',
  creditBankTransferRefHint:  '（选填，可加快审核）',
  creditUploadReceipt:        '上传转账收据',
  creditClickToUpload:        '点击上传收据',
  creditUploading:            '上传中…',
  creditSubmitRequest:        '提交申请',
  creditSubmitting:           '提交中…',
  creditReviewNote:           '我们将在 1 个工作日内完成审核。',
  creditMinAmount:            '最低充值金额为 RM 10',

  creditPendingReview:        '待审核',
  creditApproved:             '已批准',
  creditRejected:             '已拒绝',

  creditHistory:              '充值记录',
  creditNoCreditHistory:      '暂无充值记录',
  creditCredits:              '积分',
  creditReceipt:              '收据',

  creditRequestSubmitted:     (invoiceNo: string) =>
    `申请已提交 — ${invoiceNo}，我们将在 1 个工作日内完成审核。`,
  creditUploadFailed:         '上传失败，请重试。',
  creditSubmitFailed:         '提交失败，请重试。',
}

// ── ms.ts ────────────────────────────────────────────────────
export const creditKeys_ms = {
  creditAndPayout:            'Kredit Promosi',
  creditBalanceDesc:          'Dana belanjawan pemasaran anda. Kredit digunakan untuk membayar Ganjaran Rujukan dan Yuran Perkhidmatan apabila pelanggan menebus kupon.',
  creditAddCredits:           'Tambah Kredit',
  creditAddCreditsTitle:      'Tambah Kredit Promosi',

  creditHowItWorks:           'Kredit ditolak apabila kupon ditebus',
  creditReferralRewardNote:   'Ganjaran Rujukan — 10% pembelian kepada penerbit',
  creditServiceFeeNote:       'Yuran Perkhidmatan — 5% pembelian kepada platform',

  lowCreditWarning:           'Kredit Promosi anda hampir habis. Tambah kredit untuk mengekalkan perkongsian kupon.',
  topUpNow:                   'Tambah kredit sekarang',

  creditBankTransferDetails:  'Maklumat Pindahan Bank',
  creditBankName:             'Bank',
  creditAccountName:          'Nama akaun',
  creditAccountNo:            'No. akaun',
  creditTopupAmount:          'Jumlah (MYR)',
  creditWillBeAdded:          'akan ditambah sebagai Kredit Promosi',
  creditBankTransferRef:      'Rujukan Pindahan Bank',
  creditBankTransferRefHint:  '(pilihan, mempercepatkan kelulusan)',
  creditUploadReceipt:        'Muat Naik Resit Pindahan',
  creditClickToUpload:        'Klik untuk muat naik resit',
  creditUploading:            'Memuat naik…',
  creditSubmitRequest:        'Hantar Permohonan',
  creditSubmitting:           'Menghantar…',
  creditReviewNote:           'Pasukan kami akan menyemak dalam masa 1 hari bekerja.',
  creditMinAmount:            'Minimum ialah RM 10',

  creditPendingReview:        'Menunggu semakan',
  creditApproved:             'Diluluskan',
  creditRejected:             'Ditolak',

  creditHistory:              'Sejarah Kredit',
  creditNoCreditHistory:      'Tiada sejarah kredit lagi',
  creditCredits:              'kredit',
  creditReceipt:              'Resit',

  creditRequestSubmitted:     (invoiceNo: string) =>
    `Permohonan dihantar — ${invoiceNo}. Kami akan menyemak dalam 1 hari bekerja.`,
  creditUploadFailed:         'Muat naik gagal. Sila cuba lagi.',
  creditSubmitFailed:         'Penghantaran gagal. Sila cuba lagi.',
}
