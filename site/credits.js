(function () {
  'use strict';

  function byName(a, b) {
    return a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) || a.index - b.index;
  }

  var SORTERS = {
    value: function (a, b) { return (b.value - a.value) || byName(a, b); },
    name: byName,
    newest: function (a, b) { return b.checked.localeCompare(a.checked) || (b.value - a.value) || byName(a, b); }
  };

  function isTyping(target) {
    var tag = target && target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target && target.isContentEditable);
  }

  function setup() {
    var tools = document.getElementById('creditsTools');
    var table = document.getElementById('creditsTable');
    if (!tools || !table) return;
    var search = document.getElementById('creditsSearch');
    var direct = document.getElementById('creditsDirect');
    var sort = document.getElementById('creditsSort');
    var count = document.getElementById('creditsCount');
    var empty = document.getElementById('creditsEmpty');
    var chips = Array.prototype.slice.call(tools.querySelectorAll('.cr-chips .cr-chip'));
    var category = '';
    var sorted = 'value';
    var items = Array.prototype.slice.call(table.querySelectorAll('tbody.cr-item')).map(function (node, index) {
      return {
        node: node,
        index: index,
        name: node.getAttribute('data-name'),
        category: node.getAttribute('data-category'),
        audiences: (node.getAttribute('data-audience') || '').split(' '),
        access: node.getAttribute('data-access'),
        value: Number(node.getAttribute('data-value')) || 0,
        checked: node.getAttribute('data-checked'),
        closed: node.hasAttribute('data-closed'),
        search: (node.getAttribute('data-category-name') + ' ' + node.textContent).replace(/\s+/g, ' ').toLowerCase()
      };
    });

    function reorder() {
      var sorter = SORTERS[sort.value] || SORTERS.value;
      items.slice().sort(function (a, b) { return (a.closed - b.closed) || sorter(a, b); }).forEach(function (item) {
        table.insertBefore(item.node, empty);
      });
      sorted = sort.value;
    }

    function update() {
      if (sort.value !== sorted) reorder();
      var words = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
      var onlyDirect = direct.getAttribute('aria-pressed') === 'true';
      var shown = 0;
      items.forEach(function (item) {
        var match = (!category || item.category === category || (category === 'oss' && item.audiences.indexOf('open-source') !== -1)) &&
          (!onlyDirect || item.access === 'direct') &&
          words.every(function (word) { return item.search.indexOf(word) !== -1; });
        item.node.hidden = !match;
        if (match) shown += 1;
      });
      empty.hidden = shown !== 0;
      count.textContent = shown === items.length ? 'Showing all ' + items.length + ' programs' : 'Showing ' + shown + ' of ' + items.length + ' programs';
    }

    function toggle(button, open) {
      var detail = document.getElementById(button.getAttribute('aria-controls'));
      var next = typeof open === 'boolean' ? open : button.getAttribute('aria-expanded') !== 'true';
      button.setAttribute('aria-expanded', String(next));
      detail.classList.toggle('is-open', next);
    }

    items.forEach(function (item) {
      var button = item.node.querySelector('.cr-toggle');
      button.hidden = false;
      button.addEventListener('click', function (event) {
        event.stopPropagation();
        toggle(button);
      });
      item.node.querySelector('.cr-row').addEventListener('click', function (event) {
        if (event.target.closest('a, button') || String(window.getSelection())) return;
        toggle(button);
      });
    });

    function selectCategory(selected) {
      category = selected.getAttribute('data-category');
      chips.forEach(function (chip) { chip.setAttribute('aria-pressed', String(chip === selected)); });
    }

    function openLinkedProgram() {
      var target = location.hash && document.getElementById(location.hash.slice(1));
      if (!target || !target.classList.contains('cr-item')) return;
      if (target.hidden) {
        selectCategory(chips[0]);
        search.value = '';
        direct.setAttribute('aria-pressed', 'false');
        update();
      }
      toggle(target.querySelector('.cr-toggle'), true);
      target.scrollIntoView();
    }

    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        selectCategory(chip);
        update();
      });
    });

    direct.addEventListener('click', function () {
      direct.setAttribute('aria-pressed', String(direct.getAttribute('aria-pressed') !== 'true'));
      update();
    });
    search.addEventListener('input', update);
    sort.addEventListener('change', update);
    document.addEventListener('keydown', function (event) {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return;
      event.preventDefault();
      search.focus();
    });

    tools.hidden = false;
    document.documentElement.classList.add('cr-js');
    update();
    openLinkedProgram();
    window.addEventListener('hashchange', openLinkedProgram);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
  else setup();
})();
