/* Small, local demonstrations. No account, storage, analytics or API requests.
 * Encounter content is pinned in docs/creative-frontend-guide.md.
 * The two views below describe the SAME public-street / street-start moment.
 */
(() => {
  'use strict';
  const encounterViews = {
    public: {
      label: 'Member of the public',
      prompt: 'What would you say first?',
      lesson: 'A Garda can make enquiries. A request to talk is not automatically a legal obligation to stay or answer; particular powers can change this.',
      choices: [
        ['Explain your whole evening straight away.', 'You can choose to talk, but first understanding whether the conversation is voluntary helps you make an informed choice.'],
        ['Ask why you are being stopped and whether you are free to leave.', 'This asks for the status and purpose of the encounter without assuming that every request is compulsory.'],
        ['Say that Gardaí are never allowed to ask questions in public.', 'Gardaí can make general enquiries. The question is whether a particular answer or action is legally required.']
      ]
    },
    garda: {
      label: 'Garda',
      prompt: 'As the Garda, how would you make the status of the enquiry clear?',
      lesson: 'Explain the purpose and whether the person is free to leave. General enquiries do not create a detention power, and willingness to talk should not be confused with guilt or innocence.',
      choices: [
        ['Clarify that this is a voluntary enquiry and explain its purpose.', 'This helps Alex decide whether to speak without implying an obligation that has not been established.'],
        ['Let Alex assume that every question must be answered.', 'Ambiguity can turn an apparently voluntary conversation into felt compulsion. Clarify the position.']
      ]
    }
  };

  function initEncounter() {
    const sample = document.getElementById('sample-encounter');
    if (!sample || sample.dataset.enhanced) return;
    sample.dataset.enhanced = 'true';
    const byId = id => sample.querySelector(`#${id}`);
    const roles = [...sample.querySelectorAll('[data-encounter-role]')];
    // State: choose -> decide -> feedback -> explain -> compare. Decisions and
    // explanation state are retained per role while moving between perspectives.
    const state = { role: null, firstRole: null, comparing: false, choices: { public: null, garda: null }, explained: { public: false, garda: false } };
    const announce = message => { byId('encounter-announcement').textContent = message; };
    const render = () => {
      const role = state.role;
      const choiceIndex = role ? state.choices[role] : null;
      const explained = role ? state.explained[role] : false;
      sample.dataset.encounterStage = !role ? 'choose' : state.comparing ? 'compare' : explained ? 'explain' : choiceIndex !== null ? 'feedback' : 'decide';
      if (role) sample.dataset.encounterTone = role;
      else delete sample.dataset.encounterTone;
      roles.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.encounterRole === role)));
      byId('encounter-turn').hidden = !role;
      byId('encounter-step').textContent = !role ? '01 / Choose' : state.comparing ? '04 / Compare' : explained ? '04 / Compare' : choiceIndex !== null ? '03 / Understand' : '02 / Decide';
      if (!role) return;
      const view = encounterViews[role];
      byId('encounter-perspective').textContent = `${state.comparing ? 'The other perspective' : 'Your perspective'} · ${view.label}`;
      byId('encounter-question').textContent = view.prompt;
      const choices = byId('encounter-choices');
      choices.replaceChildren();
      view.choices.forEach(([label], index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'encounter-choice';
        button.dataset.encounterChoice = String(index);
        button.setAttribute('aria-pressed', String(choiceIndex === index));
        const number = document.createElement('span');
        number.className = 'encounter-choice-number';
        number.setAttribute('aria-hidden', 'true');
        number.textContent = String(index + 1).padStart(2, '0');
        const text = document.createElement('span');
        text.textContent = label;
        button.append(number, text);
        button.addEventListener('click', () => {
          state.choices[role] = index;
          state.explained[role] = false;
          render();
          // Recreating the buttons must not drop keyboard focus into the body.
          byId('encounter-choices').querySelectorAll('button')[index].focus({ preventScroll: true });
          announce(`Response selected. ${view.choices[index][1]} Open the explanation when you are ready.`);
        });
        choices.append(button);
      });
      byId('encounter-feedback').hidden = choiceIndex === null;
      byId('encounter-feedback-text').textContent = choiceIndex === null ? '' : view.choices[choiceIndex][1];
      byId('encounter-explain').hidden = explained;
      byId('encounter-explanation').hidden = !explained;
      byId('encounter-lesson').textContent = view.lesson;
      byId('encounter-compare').hidden = !explained || state.comparing;
      byId('encounter-return').hidden = !state.comparing;
      byId('encounter-memory').hidden = !state.comparing;
      const first = state.firstRole;
      const previous = first ? state.choices[first] : null;
      byId('encounter-memory').textContent = state.comparing && previous !== null ? `Your first decision is kept: “${encounterViews[first].choices[previous][0]}”` : '';
    };
    roles.forEach(button => {
      button.disabled = false;
      button.addEventListener('click', () => {
        state.role = button.dataset.encounterRole;
        state.firstRole = state.role;
        state.comparing = false;
        render();
        byId('encounter-question').focus();
        announce(`${encounterViews[state.role].label} selected. Choose a response.`);
      });
    });
    byId('encounter-explain').addEventListener('click', () => {
      if (!state.role || state.choices[state.role] === null) return;
      state.explained[state.role] = true;
      render();
      byId('encounter-explanation-title').focus();
      announce('Explanation opened. You can compare the same moment from the other perspective.');
    });
    byId('encounter-compare').addEventListener('click', () => {
      state.role = state.firstRole === 'public' ? 'garda' : 'public';
      state.comparing = true;
      render();
      byId('encounter-question').focus();
      announce(`Same moment, ${encounterViews[state.role].label} perspective. Your first response is kept.`);
    });
    byId('encounter-return').addEventListener('click', () => {
      state.role = state.firstRole;
      state.comparing = false;
      render();
      byId('encounter-question').focus();
      announce('Returned to your first perspective. Your response and explanation are kept.');
    });
    byId('encounter-reset').disabled = false;
    byId('encounter-reset').addEventListener('click', () => {
      state.role = null; state.firstRole = null; state.comparing = false;
      state.choices = { public: null, garda: null };
      state.explained = { public: false, garda: false };
      render();
      roles[0].focus({ preventScroll: true });
      announce('Sample reset. Choose a perspective to begin again.');
    });
    render();
  }

  function initCommunity() {
    const demo = document.getElementById('community-demo');
    if (!demo || demo.dataset.enhanced) return;
    demo.dataset.enhanced = 'true';
    const topics = {
      place: ['Historic village', 'Saggart village', 'Saggart is an historic village in the foothills of the Dublin Mountains, south of the N7.'],
      connections: ['Public transport', 'The Luas Red Line', 'The neighbourhood is served by Saggart, Fortunestown and Citywest Campus Luas stops, providing links through Tallaght to Dublin city centre and the Docklands.'],
      community: ['Community facilities', 'Saggart Schoolhouse Community Centre', 'The centre offers a café, classes, youth and older-person activities, community meetings and rentable spaces.']
    };
    const links = [...demo.querySelectorAll('[data-community-topic]')];
    const choose = topic => {
      const [scope, title, copy] = topics[topic];
      links.forEach(link => link.dataset.communityTopic === topic ? link.setAttribute('aria-current', 'true') : link.removeAttribute('aria-current'));
      demo.querySelector('#community-topic-scope').textContent = scope;
      demo.querySelector('#community-topic-title').textContent = title;
      demo.querySelector('#community-topic-copy').textContent = copy;
      demo.querySelector('#community-topic-link').href = `https://saggart-citywest-together.socialfabricsoftware.com/learn.html#${topic}`;
      // The initial text is already visible. Announce only a change
      // requested by the visitor, including returning to the first topic.
      if (demo.dataset.topic && demo.dataset.topic !== topic) {
        demo.querySelector('#community-announcement').textContent = `${title}. ${copy}`;
      }
      demo.dataset.topic = topic;
    };
    links.forEach(link => link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      choose(link.dataset.communityTopic);
    }));
    const reset = demo.querySelector('#community-reset');
    reset.disabled = false;
    reset.addEventListener('click', () => { choose('place'); links[0].focus(); });
    choose('place');
  }

  function initDraft() {
    const demo = document.getElementById('draft-demo');
    if (!demo || demo.dataset.enhanced) return;
    demo.dataset.enhanced = 'true';
    const form = demo.querySelector('#draft-form');
    const title = demo.querySelector('#draft-title');
    const content = demo.querySelector('#draft-content');
    const result = demo.querySelector('#draft-result');
    const announce = message => { demo.querySelector('#draft-announcement').textContent = message; };
    demo.querySelector('#draft-fields').disabled = false;
    form.addEventListener('submit', event => {
      event.preventDefault();
      // Native required validation also runs. Reject whitespace-only titles.
      if (!title.value.trim()) {
        title.setCustomValidity('Add a title for your local preview.'); title.reportValidity(); return;
      }
      demo.querySelector('#draft-result-title').textContent = title.value.trim();
      demo.querySelector('#draft-result-content').textContent = content.value.trim() || 'No story added.';
      form.hidden = true; result.hidden = false;
      demo.dataset.draftState = 'preview';
      result.focus();
      announce('Local preview ready. Nothing has been published. You can return to editing or clear the draft.');
    });
    title.addEventListener('input', () => title.setCustomValidity(''));
    demo.querySelector('#draft-edit').addEventListener('click', () => {
      result.hidden = true; form.hidden = false;
      demo.dataset.draftState = 'editing';
      title.focus();
      announce('Editing your retained draft.');
    });
    const reset = demo.querySelector('#draft-reset');
    reset.disabled = false;
    reset.addEventListener('click', () => {
      form.reset(); title.setCustomValidity('');
      demo.querySelector('#draft-result-title').textContent = '';
      demo.querySelector('#draft-result-content').textContent = '';
      result.hidden = true; form.hidden = false;
      demo.dataset.draftState = 'editing';
      title.focus();
      announce('Draft cleared.');
    });
    demo.dataset.draftState = 'editing';
  }
  const init = () => { initEncounter(); initCommunity(); initDraft(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
