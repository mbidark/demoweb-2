</main>
<div id="site-footer"></div>
<div id="site-cursor" aria-hidden="true" data-input="mouse" data-state="default">
  <span class="site-cursor-ring"></span>
  <span class="site-cursor-dot"></span>
</div>
<script>
  window.SITE_DATA = <?= json_encode($content['site'], $jsonFlags) ?>;
  window.LOCATIONS = <?= json_encode($content['locations'] ?? [], $jsonFlags) ?>;
  window.PROGRAMMES = <?= json_encode($content['programmes'] ?? [], $jsonFlags) ?>;
  window.BATCHES = <?= json_encode($content['batches'] ?? [], $jsonFlags) ?>;
  window.RESULTS = <?= json_encode($content['results'] ?? [], $jsonFlags) ?>;
  window.NOTICES = <?= json_encode($content['notices'] ?? [], $jsonFlags) ?>;
  window.TEACHERS = <?= json_encode($content['teachers'] ?? [], $jsonFlags) ?>;
  window.ABOUT_SECTIONS = <?= json_encode($content['aboutSections'] ?? [], $jsonFlags) ?>;
  window.HOME_PHOTOS = <?= json_encode($content['homePhotos'] ?? [], $jsonFlags) ?>;
  window.EVENTS = <?= json_encode($content['events'] ?? [], $jsonFlags) ?>;
</script>
<script src="js/cursor.js"></script>
<script src="js/custom-select.js"></script>
<script src="js/i18n.js"></script>
<script src="js/app.js"></script>
</body>
</html>
