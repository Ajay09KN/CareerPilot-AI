/**
 * Curated learning-resource catalog.
 *
 * IMPORTANT:
 *  - Only well-known, official or widely-used sources are listed. URLs are the public landing pages.
 *  - Every entry starts as `verification.status = 'unverified'`. Run `npm run verify:resources`
 *    (needs outbound internet) to check each link and record the result in MongoDB.
 *  - Pricing is intentionally NOT recorded. Do not label anything "free" unless it has been verified.
 *  - The AI layer may only reference resources by `key`; it can never invent URLs.
 *
 * Tuple: [key, title, url, type, difficulty, topic, technologies(|), roles(,), description]
 *   type: documentation | tutorial | video | practice | challenge | article | course | project
 *   roles: role ids, or "all"
 */
const T = [
  // ---- Web fundamentals ----
  ['mdn-html', 'MDN Web Docs: HTML', 'https://developer.mozilla.org/en-US/docs/Web/HTML', 'documentation', 'beginner', 'Web Fundamentals', 'HTML|Accessibility', 'frontend,fullstack,mobile', 'Reference documentation and guides for HTML from Mozilla.'],
  ['mdn-css', 'MDN Web Docs: CSS', 'https://developer.mozilla.org/en-US/docs/Web/CSS', 'documentation', 'beginner', 'Web Fundamentals', 'CSS|Responsive Design', 'frontend,fullstack', 'Reference documentation and guides for CSS, including layout, Flexbox and Grid.'],
  ['mdn-js', 'MDN Web Docs: JavaScript', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript', 'documentation', 'beginner', 'Programming', 'JavaScript', 'frontend,backend,fullstack,mobile', 'Language reference and guides covering JavaScript fundamentals through advanced topics.'],
  ['mdn-learn', 'MDN: Learn Web Development', 'https://developer.mozilla.org/en-US/docs/Learn_web_development', 'tutorial', 'beginner', 'Web Fundamentals', 'HTML|CSS|JavaScript|Responsive Design', 'frontend,fullstack', 'Structured learning pathway for web development beginners.'],
  ['mdn-http', 'MDN Web Docs: HTTP', 'https://developer.mozilla.org/en-US/docs/Web/HTTP', 'documentation', 'intermediate', 'Backend', 'REST APIs|Networking', 'backend,fullstack,cybersecurity', 'Explains HTTP methods, headers, status codes, caching and security.'],
  ['javascript-info', 'The Modern JavaScript Tutorial', 'https://javascript.info/', 'tutorial', 'beginner', 'Programming', 'JavaScript', 'frontend,backend,fullstack', 'Detailed, example-driven JavaScript tutorial from the basics to advanced topics.'],
  ['odin-project', 'The Odin Project', 'https://www.theodinproject.com/', 'course', 'beginner', 'Web Fundamentals', 'HTML|CSS|JavaScript|Node.js|Git & GitHub', 'frontend,backend,fullstack', 'Open-source curriculum for full-stack web development with projects.'],
  ['freecodecamp', 'freeCodeCamp Curriculum', 'https://www.freecodecamp.org/learn', 'course', 'beginner', 'Programming', 'HTML|CSS|JavaScript|Python|SQL|Data Visualization', 'all', 'Interactive lessons and certification projects across web development, data and Python.'],
  ['webdev-learn', 'web.dev Learn', 'https://web.dev/learn', 'tutorial', 'intermediate', 'Frontend', 'CSS|Responsive Design|Accessibility|Web Performance', 'frontend,fullstack', 'Course series from the Chrome team on modern web topics.'],
  ['web-a11y', 'web.dev: Learn Accessibility', 'https://web.dev/learn/accessibility', 'tutorial', 'intermediate', 'Frontend', 'Accessibility', 'frontend,fullstack,mobile', 'Course on building accessible web content and interfaces.'],
  ['web-perf', 'web.dev: Learn Performance', 'https://web.dev/learn/performance', 'tutorial', 'advanced', 'Frontend', 'Web Performance', 'frontend,fullstack', 'Guides on measuring and improving web page performance.'],
  ['webaim-intro', 'WebAIM: Introduction to Web Accessibility', 'https://webaim.org/intro/', 'article', 'beginner', 'Frontend', 'Accessibility', 'frontend,fullstack', 'Concise introduction to web accessibility principles.'],

  // ---- Frontend ----
  ['react-learn', 'React Documentation: Learn React', 'https://react.dev/learn', 'documentation', 'beginner', 'Frontend', 'React|State Management', 'frontend,fullstack,mobile', 'Official React tutorial and guides covering components, state and effects.'],
  ['react-router', 'React Router Documentation', 'https://reactrouter.com/', 'documentation', 'intermediate', 'Frontend', 'React', 'frontend,fullstack', 'Official docs for client-side routing in React.'],
  ['ts-docs', 'TypeScript Documentation', 'https://www.typescriptlang.org/docs/', 'documentation', 'intermediate', 'Programming', 'TypeScript', 'frontend,backend,fullstack', 'Official handbook and reference for TypeScript.'],
  ['tailwind-docs', 'Tailwind CSS Documentation', 'https://tailwindcss.com/docs', 'documentation', 'beginner', 'Frontend', 'Tailwind CSS|CSS|Responsive Design', 'frontend,fullstack', 'Official documentation for the utility-first CSS framework.'],
  ['nextjs-learn', 'Next.js Learn', 'https://nextjs.org/learn', 'tutorial', 'intermediate', 'Frontend', 'Next.js|React', 'frontend,fullstack', 'Official interactive course for building apps with Next.js.'],
  ['vite-guide', 'Vite Guide', 'https://vite.dev/guide/', 'documentation', 'beginner', 'Tools & Workflow', 'Build Tools', 'frontend,fullstack', 'Official guide to the Vite build tool and dev server.'],
  ['redux-toolkit', 'Redux Toolkit Documentation', 'https://redux-toolkit.js.org/', 'documentation', 'intermediate', 'Frontend', 'State Management|React', 'frontend,fullstack', 'Official docs for Redux Toolkit, the recommended way to write Redux logic.'],
  ['testing-library', 'Testing Library Documentation', 'https://testing-library.com/docs/', 'documentation', 'intermediate', 'Testing', 'Testing|React', 'frontend,fullstack,mobile', 'Guides for testing UI components the way users interact with them.'],
  ['vitest-guide', 'Vitest Guide', 'https://vitest.dev/guide/', 'documentation', 'intermediate', 'Testing', 'Testing|JavaScript', 'frontend,backend,fullstack', 'Official guide to the Vite-native unit testing framework.'],
  ['jest-docs', 'Jest Documentation', 'https://jestjs.io/docs/getting-started', 'documentation', 'intermediate', 'Testing', 'Testing|JavaScript|Node.js', 'frontend,backend,fullstack,mobile', 'Official getting-started guide for the Jest testing framework.'],
  ['playwright-docs', 'Playwright Documentation', 'https://playwright.dev/docs/intro', 'documentation', 'intermediate', 'Testing', 'Testing', 'frontend,fullstack', 'Official intro to end-to-end browser testing with Playwright.'],

  // ---- Backend & databases ----
  ['node-learn', 'Node.js: Learn', 'https://nodejs.org/en/learn', 'tutorial', 'beginner', 'Backend', 'Node.js|JavaScript', 'backend,fullstack', 'Official learning guides for Node.js.'],
  ['node-api', 'Node.js API Reference', 'https://nodejs.org/docs/latest/api/', 'documentation', 'intermediate', 'Backend', 'Node.js', 'backend,fullstack', 'Reference for Node.js built-in modules.'],
  ['express-docs', 'Express.js Documentation', 'https://expressjs.com/', 'documentation', 'beginner', 'Backend', 'Express.js|REST APIs|Node.js', 'backend,fullstack', 'Official docs for routing, middleware and error handling in Express.'],
  ['mongodb-manual', 'MongoDB Manual', 'https://www.mongodb.com/docs/manual/', 'documentation', 'intermediate', 'Databases', 'MongoDB', 'backend,fullstack,data-scientist', 'Official manual for MongoDB concepts, queries and indexing.'],
  ['mongodb-university', 'MongoDB University', 'https://learn.mongodb.com/', 'course', 'beginner', 'Databases', 'MongoDB', 'backend,fullstack', 'Official MongoDB training courses and learning paths.'],
  ['mongoose-docs', 'Mongoose Documentation', 'https://mongoosejs.com/docs/guide.html', 'documentation', 'intermediate', 'Databases', 'MongoDB|Node.js', 'backend,fullstack', 'Official guide to schemas, models and queries with Mongoose.'],
  ['postgres-tutorial', 'PostgreSQL Tutorial (Official Docs)', 'https://www.postgresql.org/docs/current/tutorial.html', 'documentation', 'beginner', 'Databases', 'PostgreSQL|SQL', 'backend,data-analyst,data-scientist', 'Introductory tutorial from the official PostgreSQL documentation.'],
  ['sqlbolt', 'SQLBolt', 'https://sqlbolt.com/', 'practice', 'beginner', 'Databases', 'SQL', 'backend,fullstack,data-analyst,data-scientist', 'Interactive lessons and exercises for learning SQL.'],
  ['jwt-intro', 'Introduction to JSON Web Tokens', 'https://jwt.io/introduction', 'article', 'intermediate', 'Backend', 'Authentication', 'backend,fullstack', 'Explains what JWTs are and when they are useful.'],
  ['owasp-auth', 'OWASP Authentication Cheat Sheet', 'https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html', 'documentation', 'intermediate', 'Security', 'Authentication|Security Fundamentals', 'backend,fullstack,cybersecurity', 'Practical guidance for implementing authentication securely.'],
  ['postman-learning', 'Postman Learning Center', 'https://learning.postman.com/', 'documentation', 'beginner', 'Backend', 'REST APIs', 'backend,fullstack,mobile', 'Guides for designing, testing and documenting APIs with Postman.'],
  ['openapi-learn', 'Learn OpenAPI', 'https://learn.openapis.org/', 'documentation', 'intermediate', 'Backend', 'REST APIs', 'backend,fullstack', 'Introductory documentation for the OpenAPI Specification.'],
  ['graphql-learn', 'Introduction to GraphQL', 'https://graphql.org/learn/', 'documentation', 'intermediate', 'Backend', 'REST APIs', 'backend,fullstack,frontend', 'Official guide to GraphQL concepts and queries.'],
  ['redis-docs', 'Redis Documentation', 'https://redis.io/docs/latest/', 'documentation', 'intermediate', 'Backend', 'Caching', 'backend,fullstack', 'Official docs covering Redis data types and caching patterns.'],
  ['rabbitmq-tutorials', 'RabbitMQ Tutorials', 'https://www.rabbitmq.com/tutorials', 'tutorial', 'intermediate', 'Backend', 'Message Queues', 'backend', 'Hands-on tutorials for messaging patterns with RabbitMQ.'],
  ['system-design-primer', 'The System Design Primer', 'https://github.com/donnemartin/system-design-primer', 'article', 'advanced', 'System Design', 'System Design|Caching|Message Queues', 'backend,fullstack,cloud', 'Community guide to designing large-scale systems and preparing for design interviews.'],
  ['twelve-factor', 'The Twelve-Factor App', 'https://12factor.net/', 'article', 'intermediate', 'Backend', 'Deployment|System Design', 'backend,fullstack,devops,cloud', 'Methodology for building portable, deployable software-as-a-service apps.'],
  ['vercel-docs', 'Vercel Documentation', 'https://vercel.com/docs', 'documentation', 'beginner', 'Tools & Workflow', 'Deployment', 'frontend,fullstack', 'Platform documentation for deploying front-end and full-stack apps.'],
  ['render-docs', 'Render Documentation', 'https://render.com/docs', 'documentation', 'beginner', 'Tools & Workflow', 'Deployment', 'backend,fullstack', 'Platform documentation for deploying web services and databases.'],
  ['netlify-docs', 'Netlify Documentation', 'https://docs.netlify.com/', 'documentation', 'beginner', 'Tools & Workflow', 'Deployment', 'frontend,fullstack', 'Platform documentation for deploying static and serverless sites.'],

  // ---- Tools ----
  ['git-book', 'Pro Git Book', 'https://git-scm.com/book/en/v2', 'documentation', 'beginner', 'Tools & Workflow', 'Git & GitHub', 'all', 'Comprehensive book on Git from the official Git website.'],
  ['github-docs', 'GitHub Docs: Get Started', 'https://docs.github.com/en/get-started', 'documentation', 'beginner', 'Tools & Workflow', 'Git & GitHub', 'all', 'Official guides for GitHub repositories, pull requests and collaboration.'],
  ['github-student-pack', 'GitHub Education', 'https://education.github.com/pack', 'article', 'beginner', 'Career', 'Git & GitHub', 'all', 'GitHub program page for students; check the page for current eligibility and offers.'],

  // ---- Programming, DSA & practice ----
  ['cs50x', 'CS50x: Introduction to Computer Science', 'https://cs50.harvard.edu/x/', 'course', 'beginner', 'Programming', 'Data Structures & Algorithms|Problem Solving|Python|SQL', 'all', 'Harvard\'s introductory computer science course with problem sets.'],
  ['cs50p', 'CS50\'s Introduction to Programming with Python', 'https://cs50.harvard.edu/python/', 'course', 'beginner', 'Programming', 'Python', 'data-analyst,data-scientist,ml-engineer,devops,cybersecurity', 'Harvard\'s introductory Python programming course.'],
  ['python-tutorial', 'The Python Tutorial', 'https://docs.python.org/3/tutorial/', 'documentation', 'beginner', 'Programming', 'Python', 'all', 'Official Python tutorial from python.org.'],
  ['dev-java', 'Dev.java Learn', 'https://dev.java/learn/', 'tutorial', 'beginner', 'Programming', 'Java', 'backend,mobile', 'Official learning hub for the Java language.'],
  ['leetcode', 'LeetCode', 'https://leetcode.com/', 'challenge', 'intermediate', 'Data Structures & Algorithms', 'Data Structures & Algorithms|Problem Solving', 'all', 'Coding problems for practicing algorithms and data structures. Check the site for plan details.'],
  ['neetcode', 'NeetCode Roadmap', 'https://neetcode.io/roadmap', 'practice', 'intermediate', 'Data Structures & Algorithms', 'Data Structures & Algorithms|Problem Solving', 'all', 'Organized roadmap of coding-interview problem patterns.'],
  ['hackerrank', 'HackerRank', 'https://www.hackerrank.com/', 'challenge', 'beginner', 'Data Structures & Algorithms', 'Problem Solving|SQL|Python|Data Structures & Algorithms', 'all', 'Coding challenges and skill practice across languages and domains.'],
  ['exercism', 'Exercism', 'https://exercism.org/', 'practice', 'beginner', 'Programming', 'JavaScript|Python|Java|Kotlin|Swift|Dart|Bash Scripting', 'all', 'Language tracks with exercises and optional mentoring.'],
  ['cp-algorithms', 'cp-algorithms', 'https://cp-algorithms.com/', 'article', 'advanced', 'Data Structures & Algorithms', 'Data Structures & Algorithms', 'backend,fullstack,ml-engineer', 'Detailed articles on algorithms and data structures.'],
  ['visualgo', 'VisuAlgo', 'https://visualgo.net/', 'tutorial', 'beginner', 'Data Structures & Algorithms', 'Data Structures & Algorithms', 'all', 'Animated visualizations of common data structures and algorithms.'],

  // ---- Data analysis ----
  ['pandas-docs', 'pandas: Getting Started', 'https://pandas.pydata.org/docs/getting_started/index.html', 'documentation', 'beginner', 'Data Analysis', 'Pandas|Data Cleaning|Python', 'data-analyst,data-scientist,ml-engineer', 'Official getting-started tutorials for pandas.'],
  ['numpy-learn', 'NumPy: Learn', 'https://numpy.org/learn/', 'tutorial', 'beginner', 'Data Analysis', 'NumPy|Python', 'data-analyst,data-scientist,ml-engineer', 'Official collection of NumPy tutorials and learning resources.'],
  ['matplotlib-docs', 'Matplotlib Documentation', 'https://matplotlib.org/stable/', 'documentation', 'beginner', 'Data Analysis', 'Data Visualization|Python', 'data-analyst,data-scientist', 'Official documentation and gallery for Matplotlib plotting.'],
  ['seaborn-tutorial', 'seaborn Tutorial', 'https://seaborn.pydata.org/tutorial.html', 'tutorial', 'beginner', 'Data Analysis', 'Data Visualization|Python', 'data-analyst,data-scientist', 'Official tutorial for statistical data visualization with seaborn.'],
  ['kaggle-learn', 'Kaggle Learn', 'https://www.kaggle.com/learn', 'course', 'beginner', 'Data Analysis', 'Python|Pandas|SQL|Machine Learning|Data Visualization|Feature Engineering|Deep Learning', 'data-analyst,data-scientist,ml-engineer', 'Short, hands-on micro-courses in data science topics.'],
  ['khan-statistics', 'Khan Academy: Statistics and Probability', 'https://www.khanacademy.org/math/statistics-probability', 'course', 'beginner', 'Data Analysis', 'Statistics|Probability', 'data-analyst,data-scientist,ml-engineer', 'Lessons and exercises covering statistics and probability fundamentals.'],
  ['khan-linear-algebra', 'Khan Academy: Linear Algebra', 'https://www.khanacademy.org/math/linear-algebra', 'course', 'intermediate', 'Machine Learning', 'Linear Algebra', 'data-scientist,ml-engineer', 'Lessons and exercises on vectors, matrices and transformations.'],
  ['3b1b-linear-algebra', '3Blue1Brown: Linear Algebra', 'https://www.3blue1brown.com/topics/linear-algebra', 'video', 'intermediate', 'Machine Learning', 'Linear Algebra', 'data-scientist,ml-engineer', 'Visual video series building geometric intuition for linear algebra.'],
  ['3b1b-calculus', '3Blue1Brown: Calculus', 'https://www.3blue1brown.com/topics/calculus', 'video', 'intermediate', 'Machine Learning', 'Calculus', 'ml-engineer,data-scientist', 'Visual video series on the core ideas of calculus.'],
  ['statquest', 'StatQuest', 'https://statquest.org/', 'video', 'beginner', 'Data Analysis', 'Statistics|Machine Learning|Probability', 'data-analyst,data-scientist,ml-engineer', 'Clear video explanations of statistics and machine learning concepts.'],
  ['powerbi-learn', 'Microsoft Learn: Power BI', 'https://learn.microsoft.com/en-us/power-bi/', 'documentation', 'beginner', 'Data Analysis', 'BI Tools|Data Visualization', 'data-analyst', 'Official documentation and learning paths for Power BI.'],
  ['tableau-training', 'Tableau Training', 'https://www.tableau.com/learn/training', 'course', 'beginner', 'Data Analysis', 'BI Tools|Data Visualization', 'data-analyst', 'Official Tableau training resources. Check the site for availability and pricing.'],
  ['excel-support', 'Microsoft Excel Help & Learning', 'https://support.microsoft.com/en-us/excel', 'documentation', 'beginner', 'Data Analysis', 'Excel', 'data-analyst', 'Official Excel support articles, tutorials and function references.'],
  ['google-data-analytics', 'Google Data Analytics Certificate (Coursera)', 'https://www.coursera.org/professional-certificates/google-data-analytics', 'course', 'beginner', 'Data Analysis', 'Excel|SQL|Data Cleaning|Data Visualization|Data Storytelling|Business Understanding', 'data-analyst', 'Professional certificate program on Coursera. Check the page for current pricing and terms.'],
  ['jupyter-docs', 'Project Jupyter Documentation', 'https://docs.jupyter.org/en/latest/', 'documentation', 'beginner', 'Data Analysis', 'Jupyter', 'data-analyst,data-scientist,ml-engineer', 'Official documentation for Jupyter notebooks.'],
  ['spark-docs', 'Apache Spark Documentation', 'https://spark.apache.org/docs/latest/', 'documentation', 'advanced', 'Data Analysis', 'Big Data Tools', 'data-scientist,data-analyst,ml-engineer', 'Official documentation for Apache Spark.'],

  // ---- Machine learning & AI ----
  ['sklearn-guide', 'scikit-learn User Guide', 'https://scikit-learn.org/stable/user_guide.html', 'documentation', 'intermediate', 'Machine Learning', 'scikit-learn|Machine Learning|Model Evaluation|Feature Engineering', 'data-scientist,ml-engineer', 'Official guide to machine learning algorithms and tools in scikit-learn.'],
  ['sklearn-tutorials', 'scikit-learn Tutorials', 'https://scikit-learn.org/stable/tutorial/index.html', 'tutorial', 'beginner', 'Machine Learning', 'scikit-learn|Machine Learning', 'data-scientist,ml-engineer', 'Official tutorials for getting started with scikit-learn.'],
  ['google-mlcc', 'Google Machine Learning Crash Course', 'https://developers.google.com/machine-learning/crash-course', 'course', 'beginner', 'Machine Learning', 'Machine Learning|Deep Learning|Model Evaluation', 'data-scientist,ml-engineer', 'Google\'s practical introduction to machine learning with exercises.'],
  ['coursera-ml', 'Machine Learning Specialization (Coursera)', 'https://www.coursera.org/specializations/machine-learning-introduction', 'course', 'intermediate', 'Machine Learning', 'Machine Learning|Python', 'data-scientist,ml-engineer', 'Foundational machine learning specialization on Coursera. Check the page for current pricing.'],
  ['fastai', 'Practical Deep Learning for Coders (fast.ai)', 'https://course.fast.ai/', 'course', 'intermediate', 'Machine Learning', 'Deep Learning|PyTorch', 'ml-engineer,data-scientist', 'Code-first course on deep learning.'],
  ['pytorch-tutorials', 'PyTorch Tutorials', 'https://pytorch.org/tutorials/', 'tutorial', 'intermediate', 'Machine Learning', 'PyTorch|Deep Learning', 'ml-engineer,data-scientist', 'Official tutorials for building and training models with PyTorch.'],
  ['tensorflow-tutorials', 'TensorFlow Tutorials', 'https://www.tensorflow.org/tutorials', 'tutorial', 'intermediate', 'Machine Learning', 'TensorFlow|Deep Learning', 'ml-engineer,data-scientist', 'Official TensorFlow tutorials.'],
  ['hf-learn', 'Hugging Face Learn', 'https://huggingface.co/learn', 'course', 'intermediate', 'Machine Learning', 'NLP|Deep Learning|Computer Vision|LLM Applications', 'ml-engineer,data-scientist', 'Courses on NLP, computer vision and working with open models.'],
  ['hf-llm-course', 'Hugging Face LLM Course', 'https://huggingface.co/learn/llm-course', 'course', 'intermediate', 'Machine Learning', 'NLP|LLM Applications', 'ml-engineer,data-scientist', 'Course on using transformers and large language models.'],
  ['claude-prompting', 'Claude Docs: Prompt Engineering Overview', 'https://docs.claude.com/en/docs/build-with-claude/prompt-engineering/overview', 'documentation', 'intermediate', 'Machine Learning', 'LLM Applications', 'ml-engineer,data-scientist,backend,fullstack', 'Guidance on writing effective prompts for large language models.'],
  ['mlflow-docs', 'MLflow Documentation', 'https://mlflow.org/docs/latest/', 'documentation', 'advanced', 'Machine Learning', 'MLOps|Model Deployment', 'ml-engineer,data-scientist', 'Official docs for experiment tracking and model lifecycle management.'],
  ['google-mlops', 'Google Cloud: MLOps Pipelines Architecture', 'https://cloud.google.com/architecture/mlops-continuous-delivery-and-automation-pipelines-in-machine-learning', 'article', 'advanced', 'Machine Learning', 'MLOps|Model Deployment', 'ml-engineer', 'Architecture guide on continuous delivery and automation for ML.'],
  ['cs231n', 'Stanford CS231n: Deep Learning for Computer Vision', 'https://cs231n.stanford.edu/', 'course', 'advanced', 'Machine Learning', 'Computer Vision|Deep Learning', 'ml-engineer', 'Stanford course materials on convolutional neural networks and vision.'],
  ['cs224n', 'Stanford CS224N: NLP with Deep Learning', 'https://web.stanford.edu/class/cs224n/', 'course', 'advanced', 'Machine Learning', 'NLP|Deep Learning', 'ml-engineer', 'Stanford course materials on natural language processing.'],

  // ---- DevOps & cloud ----
  ['linux-journey', 'Linux Journey', 'https://linuxjourney.com/', 'tutorial', 'beginner', 'DevOps', 'Linux|Bash Scripting', 'devops,cloud,cybersecurity,backend', 'Beginner-friendly lessons on Linux fundamentals.'],
  ['linux-cli-book', 'The Linux Command Line', 'https://linuxcommand.org/tlcl.php', 'article', 'beginner', 'DevOps', 'Linux|Bash Scripting', 'devops,cloud,cybersecurity', 'Book-length guide to the Linux shell and scripting.'],
  ['bash-guide', 'Greg\'s Wiki: Bash Guide', 'https://mywiki.wooledge.org/BashGuide', 'article', 'intermediate', 'DevOps', 'Bash Scripting', 'devops,cloud,cybersecurity', 'Community-maintained guide to writing correct Bash.'],
  ['docker-start', 'Docker: Get Started', 'https://docs.docker.com/get-started/', 'documentation', 'beginner', 'DevOps', 'Docker', 'devops,cloud,backend,fullstack,ml-engineer', 'Official introduction to containers and Docker.'],
  ['k8s-tutorials', 'Kubernetes Tutorials', 'https://kubernetes.io/docs/tutorials/', 'tutorial', 'intermediate', 'DevOps', 'Kubernetes', 'devops,cloud', 'Official Kubernetes tutorials for deploying and managing workloads.'],
  ['github-actions', 'GitHub Actions Documentation', 'https://docs.github.com/en/actions', 'documentation', 'intermediate', 'DevOps', 'CI/CD', 'devops,cloud,backend,fullstack', 'Official docs for automating build, test and deployment workflows.'],
  ['terraform-tutorials', 'HashiCorp Terraform Tutorials', 'https://developer.hashicorp.com/terraform/tutorials', 'tutorial', 'intermediate', 'DevOps', 'Infrastructure as Code', 'devops,cloud', 'Official tutorials for infrastructure as code with Terraform.'],
  ['ansible-docs', 'Ansible Documentation', 'https://docs.ansible.com/', 'documentation', 'intermediate', 'DevOps', 'Configuration Management', 'devops', 'Official documentation for Ansible automation.'],
  ['prometheus-docs', 'Prometheus Documentation', 'https://prometheus.io/docs/introduction/overview/', 'documentation', 'intermediate', 'DevOps', 'Monitoring & Logging', 'devops,cloud', 'Official overview of the Prometheus monitoring system.'],
  ['grafana-docs', 'Grafana Documentation', 'https://grafana.com/docs/grafana/latest/', 'documentation', 'intermediate', 'DevOps', 'Monitoring & Logging|Data Visualization', 'devops,cloud', 'Official docs for dashboards and observability with Grafana.'],
  ['nginx-docs', 'nginx Documentation', 'https://nginx.org/en/docs/', 'documentation', 'intermediate', 'DevOps', 'Web Servers', 'devops,backend', 'Official documentation for the nginx web server and reverse proxy.'],
  ['sre-book', 'Google SRE Book', 'https://sre.google/sre-book/table-of-contents/', 'article', 'advanced', 'DevOps', 'Monitoring & Logging|Incident Response', 'devops,cloud,cybersecurity', 'Google\'s book on site reliability engineering practices.'],
  ['cloudflare-learning', 'Cloudflare Learning Center', 'https://www.cloudflare.com/learning/', 'article', 'beginner', 'Cloud', 'Networking|Security Fundamentals|Cloud Fundamentals|Cryptography', 'devops,cloud,cybersecurity,backend', 'Explainers on networking, security and web infrastructure.'],
  ['practical-networking', 'Practical Networking', 'https://www.practicalnetworking.net/', 'tutorial', 'beginner', 'Cloud', 'Networking', 'devops,cloud,cybersecurity', 'Tutorials explaining networking concepts clearly.'],
  ['aws-skill-builder', 'AWS Skill Builder', 'https://skillbuilder.aws/', 'course', 'beginner', 'Cloud', 'AWS|Cloud Fundamentals', 'cloud,devops', 'Official AWS training catalog. Check the site for what is available at no cost.'],
  ['aws-docs', 'AWS Documentation', 'https://docs.aws.amazon.com/', 'documentation', 'intermediate', 'Cloud', 'AWS|Storage & Databases', 'cloud,devops,backend', 'Official documentation for AWS services.'],
  ['aws-well-architected', 'AWS Well-Architected Framework', 'https://aws.amazon.com/architecture/well-architected/', 'article', 'intermediate', 'Cloud', 'Cloud Fundamentals|Cost Management|Cloud Security', 'cloud,devops', 'Best-practice framework for designing and operating cloud workloads.'],
  ['aws-iam', 'AWS IAM User Guide', 'https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction.html', 'documentation', 'intermediate', 'Cloud', 'Identity & Access Management|Cloud Security', 'cloud,cybersecurity,devops', 'Official introduction to identity and access management on AWS.'],
  ['aws-lambda', 'AWS Lambda Developer Guide', 'https://docs.aws.amazon.com/lambda/latest/dg/welcome.html', 'documentation', 'intermediate', 'Cloud', 'Serverless', 'cloud,backend', 'Official guide to serverless functions on AWS.'],
  ['azure-learn', 'Microsoft Learn: Azure Training', 'https://learn.microsoft.com/en-us/training/azure/', 'course', 'beginner', 'Cloud', 'Azure|Cloud Fundamentals', 'cloud,devops', 'Official Microsoft learning paths for Azure.'],
  ['gcp-skills-boost', 'Google Cloud Skills Boost', 'https://www.cloudskillsboost.google/', 'course', 'beginner', 'Cloud', 'Google Cloud|Cloud Fundamentals', 'cloud,devops,ml-engineer', 'Google Cloud\'s hands-on labs and learning paths.'],
  ['finops-intro', 'FinOps Foundation: What is FinOps?', 'https://www.finops.org/introduction/what-is-finops/', 'article', 'intermediate', 'Cloud', 'Cost Management', 'cloud', 'Introduction to managing cloud financial operations.'],

  // ---- Security ----
  ['owasp-top10', 'OWASP Top 10', 'https://owasp.org/www-project-top-ten/', 'documentation', 'beginner', 'Security', 'OWASP Top 10|Security Fundamentals', 'cybersecurity,backend,fullstack,frontend', 'The OWASP list of the most critical web application security risks.'],
  ['owasp-cheatsheets', 'OWASP Cheat Sheet Series', 'https://cheatsheetseries.owasp.org/', 'documentation', 'intermediate', 'Security', 'Security Fundamentals|OWASP Top 10|Authentication|Cryptography', 'cybersecurity,backend,fullstack', 'Concise guidance on securing applications.'],
  ['portswigger', 'PortSwigger Web Security Academy', 'https://portswigger.net/web-security', 'course', 'intermediate', 'Security', 'OWASP Top 10|Vulnerability Assessment|Penetration Testing', 'cybersecurity', 'Learning material and labs on web vulnerabilities.'],
  ['tryhackme', 'TryHackMe', 'https://tryhackme.com/', 'practice', 'beginner', 'Security', 'Security Fundamentals|Penetration Testing|Networking|Linux', 'cybersecurity', 'Guided, hands-on cybersecurity rooms. Check the site for plan details.'],
  ['htb-academy', 'Hack The Box Academy', 'https://academy.hackthebox.com/', 'course', 'intermediate', 'Security', 'Penetration Testing|Vulnerability Assessment', 'cybersecurity', 'Structured cybersecurity training modules. Check the site for plan details.'],
  ['overthewire', 'OverTheWire Wargames', 'https://overthewire.org/wargames/', 'challenge', 'beginner', 'Security', 'Linux|Security Fundamentals', 'cybersecurity,devops', 'Wargames that teach security concepts through puzzles.'],
  ['nist-csf', 'NIST Cybersecurity Framework', 'https://www.nist.gov/cyberframework', 'documentation', 'intermediate', 'Security', 'Risk Management|Security Fundamentals', 'cybersecurity', 'Framework for managing cybersecurity risk.'],
  ['cryptopals', 'Cryptopals Crypto Challenges', 'https://cryptopals.com/', 'challenge', 'advanced', 'Security', 'Cryptography', 'cybersecurity', 'Practical exercises for learning cryptography by breaking it.'],
  ['crypto101', 'Crypto 101', 'https://www.crypto101.io/', 'article', 'intermediate', 'Security', 'Cryptography', 'cybersecurity', 'Introductory book on cryptography for programmers.'],
  ['mitre-attack', 'MITRE ATT&CK', 'https://attack.mitre.org/', 'documentation', 'intermediate', 'Security', 'Incident Response|SIEM & Log Analysis|Vulnerability Assessment', 'cybersecurity', 'Knowledge base of adversary tactics and techniques.'],
  ['wireshark-guide', 'Wireshark User\'s Guide', 'https://www.wireshark.org/docs/wsug_html_chunked/', 'documentation', 'intermediate', 'Security', 'Networking|SIEM & Log Analysis', 'cybersecurity,devops', 'Official guide to analyzing network traffic with Wireshark.'],
  ['security-onion', 'Security Onion Documentation', 'https://docs.securityonion.net/', 'documentation', 'intermediate', 'Security', 'SIEM & Log Analysis|Incident Response', 'cybersecurity', 'Documentation for an open-source platform for threat hunting and monitoring.'],
  ['nist-800-61', 'NIST SP 800-61: Computer Security Incident Handling Guide', 'https://csrc.nist.gov/pubs/sp/800/61/r2/final', 'documentation', 'intermediate', 'Security', 'Incident Response', 'cybersecurity', 'NIST guidance on incident response handling.'],
  ['ms-windows-server', 'Microsoft Learn: Windows Server', 'https://learn.microsoft.com/en-us/windows-server/', 'documentation', 'intermediate', 'Security', 'Windows Administration', 'cybersecurity', 'Official Windows Server documentation.'],

  // ---- Mobile ----
  ['android-courses', 'Android Developers: Courses', 'https://developer.android.com/courses', 'course', 'beginner', 'Mobile', 'Android SDK|Kotlin|Mobile UI Design', 'mobile', 'Official Android training courses and learning pathways.'],
  ['kotlin-docs', 'Kotlin Documentation', 'https://kotlinlang.org/docs/home.html', 'documentation', 'beginner', 'Mobile', 'Kotlin', 'mobile,backend', 'Official docs and tutorials for Kotlin.'],
  ['swiftui-tutorials', 'Apple: SwiftUI Tutorials', 'https://developer.apple.com/tutorials/swiftui', 'tutorial', 'beginner', 'Mobile', 'Swift|Mobile UI Design', 'mobile', 'Official step-by-step SwiftUI tutorials from Apple.'],
  ['swift-docs', 'Swift Documentation', 'https://www.swift.org/documentation/', 'documentation', 'beginner', 'Mobile', 'Swift', 'mobile', 'Official documentation for the Swift language.'],
  ['flutter-docs', 'Flutter Documentation', 'https://docs.flutter.dev/', 'documentation', 'beginner', 'Mobile', 'Flutter|Dart|State Management|Mobile UI Design', 'mobile', 'Official docs for building cross-platform apps with Flutter.'],
  ['dart-guides', 'Dart Documentation', 'https://dart.dev/guides', 'documentation', 'beginner', 'Mobile', 'Dart', 'mobile', 'Official guides for the Dart language.'],
  ['react-native-docs', 'React Native Documentation', 'https://reactnative.dev/docs/getting-started', 'documentation', 'beginner', 'Mobile', 'React Native|JavaScript|Mobile UI Design', 'mobile,frontend', 'Official docs for building native apps with React.'],
  ['firebase-docs', 'Firebase Documentation', 'https://firebase.google.com/docs', 'documentation', 'beginner', 'Mobile', 'Firebase|Push Notifications|Authentication', 'mobile,fullstack', 'Official docs for Firebase backend services.'],
  ['material-design', 'Material Design 3', 'https://m3.material.io/', 'documentation', 'beginner', 'Mobile', 'Mobile UI Design', 'mobile,frontend', 'Google\'s design system guidance and components.'],
  ['apple-hig', 'Apple Human Interface Guidelines', 'https://developer.apple.com/design/human-interface-guidelines/', 'documentation', 'intermediate', 'Mobile', 'Mobile UI Design', 'mobile', 'Apple\'s design guidance for its platforms.'],
  ['android-distribute', 'Android Developers: Distribute your app', 'https://developer.android.com/distribute', 'documentation', 'intermediate', 'Mobile', 'App Store Deployment', 'mobile', 'Official guidance for publishing Android apps.'],
  ['app-store-submit', 'Apple: Submit your apps to the App Store', 'https://developer.apple.com/app-store/submitting/', 'documentation', 'intermediate', 'Mobile', 'App Store Deployment', 'mobile', 'Official guidance for submitting iOS apps.'],

  // ---- Additional coverage ----
  ['experiment-guide', 'Trustworthy Online Controlled Experiments (book site)', 'https://experimentguide.com/', 'article', 'advanced', 'Data Analysis', 'A/B Testing|Experiment Design', 'data-analyst,data-scientist', 'Companion site for a book on running and interpreting online experiments.'],
  ['khan-designing-studies', 'Khan Academy: Designing Studies', 'https://www.khanacademy.org/math/statistics-probability/designing-studies', 'course', 'beginner', 'Data Analysis', 'Experiment Design|Statistics', 'data-analyst,data-scientist', 'Lessons on sampling, experiments and study design.'],
  ['autopsy-site', 'Autopsy Digital Forensics Platform', 'https://www.autopsy.com/', 'documentation', 'advanced', 'Security', 'Digital Forensics', 'cybersecurity', 'Project site for an open-source digital forensics platform and its training links.'],
  ['android-room', 'Android Developers: Save data in a local database with Room', 'https://developer.android.com/training/data-storage/room', 'documentation', 'intermediate', 'Mobile', 'Local Storage & Databases|Android SDK|Kotlin', 'mobile', 'Official guide to local persistence on Android with Room.'],
  ['flutter-persistence', 'Flutter Cookbook: Persistence', 'https://docs.flutter.dev/cookbook/persistence', 'documentation', 'intermediate', 'Mobile', 'Local Storage & Databases|Flutter|Dart', 'mobile', 'Official recipes for storing data locally in Flutter apps.'],

  // ---- Interview prep & career ----
  ['tech-interview-handbook', 'Tech Interview Handbook', 'https://www.techinterviewhandbook.org/', 'article', 'intermediate', 'Interview Prep', 'Data Structures & Algorithms|Communication|Problem Solving', 'all', 'Guide to coding, system design and behavioral interviews.'],
  ['tih-resume', 'Tech Interview Handbook: Resume Guide', 'https://www.techinterviewhandbook.org/resume/', 'article', 'beginner', 'Career', 'Communication', 'all', 'Guidance on writing a software engineering resume.'],
  ['tih-behavioral', 'Tech Interview Handbook: Behavioral Interview', 'https://www.techinterviewhandbook.org/behavioral-interview/', 'article', 'beginner', 'Interview Prep', 'Communication', 'all', 'Preparing for behavioral interview questions.'],
  ['pramp', 'Pramp: Peer Mock Interviews', 'https://www.pramp.com/', 'practice', 'intermediate', 'Interview Prep', 'Problem Solving|Communication', 'all', 'Peer-to-peer mock interview practice platform. Check the site for current availability.'],
  ['roadmap-sh', 'roadmap.sh', 'https://roadmap.sh/', 'article', 'beginner', 'Career', 'Problem Solving', 'all', 'Community-made visual roadmaps for many tech roles.'],
];

const HOST_PROVIDER = {
  'developer.mozilla.org': 'MDN',
  'react.dev': 'React',
  'nodejs.org': 'Node.js',
  'expressjs.com': 'Express',
  'docs.github.com': 'GitHub',
  'git-scm.com': 'Git',
  'docs.docker.com': 'Docker',
  'kubernetes.io': 'Kubernetes',
  'learn.microsoft.com': 'Microsoft Learn',
  'docs.python.org': 'Python.org',
  'www.coursera.org': 'Coursera',
  'cheatsheetseries.owasp.org': 'OWASP',
  'owasp.org': 'OWASP',
  'web.dev': 'web.dev',
  'cs50.harvard.edu': 'Harvard CS50',
  'www.kaggle.com': 'Kaggle',
};

const ALL_ROLE_IDS = [
  'frontend', 'backend', 'fullstack', 'data-analyst', 'data-scientist',
  'ml-engineer', 'devops', 'cloud', 'cybersecurity', 'mobile',
];

export const RESOURCE_CATALOG = T.map(([key, title, url, type, difficulty, topic, techs, roles, description]) => {
  const host = new URL(url).hostname;
  return {
    key,
    title,
    url,
    type,
    difficulty,
    topic,
    technologies: techs.split('|'),
    roles: roles === 'all' ? ALL_ROLE_IDS : roles.split(','),
    description,
    provider: HOST_PROVIDER[host] || host.replace(/^www\./, ''),
  };
});

export const RESOURCE_KEYS = new Set(RESOURCE_CATALOG.map((r) => r.key));
