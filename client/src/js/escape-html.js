(function (root) {
    function escapeHTML(value) {
        return String(value ?? '').replace(/[&<>"']/g, character => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        })[character]);
    }

    root.escapeHTML = escapeHTML;
    if (typeof module !== 'undefined' && module.exports) module.exports = escapeHTML;
}(typeof window !== 'undefined' ? window : globalThis));
