export function parseSpectrumCsvText(text) {
  const rows = String(text || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  if (rows.length < 2) {
    throw new Error('CSV 内容为空或没有数据行。')
  }

  const points = rows
    .slice(1)
    .map((line) => line.split(','))
    .map(([wavelength, intensity]) => ({
      wavelength: Number(wavelength),
      intensity: Number(intensity),
    }))
    .filter(
      (point) =>
        Number.isFinite(point.wavelength) && Number.isFinite(point.intensity)
    )

  if (!points.length) {
    throw new Error('CSV 中没有有效的波长和强度数据。')
  }

  return {
    samplePoints: points.length,
    wavelengthStart: points[0].wavelength,
    wavelengthEnd: points[points.length - 1].wavelength,
    peakIntensity: Number(
      Math.max(...points.map((point) => point.intensity)).toFixed(2)
    ),
  }
}

export async function parseSpectrumCsv(file) {
  return {
    resultType: 'spectrum-csv',
    fileName: file.name,
    fileSizeKb: Number((file.size / 1024).toFixed(1)),
    capturedAt: new Date().toLocaleString(),
    metrics: parseSpectrumCsvText(await file.text()),
  }
}

function readImageSize(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()

    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve({ width: image.width, height: image.height })
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('无法读取图像尺寸。'))
    }
    image.src = url
  })
}

export async function parseImageResult(file) {
  const imageSize = await readImageSize(file)

  return {
    resultType: 'camera-image',
    fileName: file.name,
    fileSizeKb: Number((file.size / 1024).toFixed(1)),
    capturedAt: new Date().toLocaleString(),
    metrics: {
      width: imageSize.width,
      height: imageSize.height,
      format: file.type || 'image',
    },
  }
}
