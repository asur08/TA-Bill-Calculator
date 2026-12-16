/** Plain-words messages for the screens. */
export function decodeFailureMessage(reason: 'notABill' | 'damaged' | 'newerVersion'): string {
  switch (reason) {
    case 'notABill': return 'This is not a TA bill file or QR code.'
    case 'damaged': return 'Could not read this bill. The file or the scan looks damaged. Try again, or scan a clearer picture.'
    case 'newerVersion': return 'This bill was made with a newer version of the TA Bill Calculator. Please open the latest version.'
  }
}
