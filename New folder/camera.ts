export function cameraErrorMessage(error: unknown) {
  const name = error instanceof DOMException ? error.name : "";
  const message = error instanceof Error ? error.message.toLowerCase() : "";

  if (name === "NotAllowedError" || message.includes("permission"))
    return "يرجى السماح للكاميرا لاستخدام QR Scanner ثم الضغط على حاول مرة أخرى.";
  if (
    name === "NotFoundError" ||
    message.includes("no camera") ||
    message.includes("لم يتم العثور")
  )
    return "لم يتم العثور على كاميرا متاحة في هذا الجهاز.";
  if (
    name === "NotReadableError" ||
    name === "AbortError" ||
    message.includes("busy") ||
    message.includes("could not start video source")
  )
    return "الكاميرا مشغولة أو مستخدمة في تطبيق آخر. أغلقه ثم حاول مرة أخرى.";
  if (name === "SecurityError" || !window.isSecureContext)
    return "يلزم فتح الصفحة عبر HTTPS أو localhost لاستخدام الكاميرا.";
  if (message.includes("not supported") || message.includes("لا يدعم"))
    return "هذا المتصفح لا يدعم تشغيل الكاميرا. استخدم متصفحًا حديثًا أو USB Scanner.";
  return "تعذر تشغيل الكاميرا. تحقق من صلاحيات المتصفح ثم حاول مرة أخرى.";
}
