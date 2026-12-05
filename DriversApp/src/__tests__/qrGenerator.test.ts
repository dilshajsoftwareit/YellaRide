import { generateQrMatrix } from '../utils/qrGenerator';

function isFinderAt(matrix: boolean[][], top: number, left: number): boolean {
  for (let r = 0; r < 7; r += 1) {
    for (let c = 0; c < 7; c += 1) {
      const border = r === 0 || r === 6 || c === 0 || c === 6;
      const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      if (matrix[top + r][left + c] !== (border || center)) {
        return false;
      }
    }
  }
  return true;
}

describe('Local QR Generator (UPI Payment URI)', () => {
  test('encodes UPI payment deep link into valid square QR matrix with 3 finder patterns', () => {
    const uri = 'upi://pay?pa=ramesh.driver@okaxis&pn=Ramesh%20Kumar&am=201&cu=INR&tn=ride_100';
    const matrix = generateQrMatrix(uri);

    expect(matrix.length).toBeGreaterThanOrEqual(29);
    expect(matrix.every((row) => row.length === matrix.length)).toBe(true);
    expect(isFinderAt(matrix, 0, 0)).toBe(true);
    expect(isFinderAt(matrix, 0, matrix.length - 7)).toBe(true);
    expect(isFinderAt(matrix, matrix.length - 7, 0)).toBe(true);
  });
});
