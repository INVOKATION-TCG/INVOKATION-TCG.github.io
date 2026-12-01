nov 26, 2026

## **Reunión del 26 nov 2026 a las 15:03 GMT-03:00**

Registros de la reunión [Transcripción](https://docs.google.com/document/d/1twAUW80C7aKm8ky58uK4EFmrjm7TciBsLgrmrIZx-xY/edit?usp=drive_web&tab=t.ix1nk7dlmimg) [Grabación](https://drive.google.com/file/d/1hWywMfrvk196Q8HmCFAUkDYw94PB55d8/view?usp=drive_web) 

### **Resumen**

Revisión del juego Invocation con desarrollo web y monetización publicitaria.

**Diseño y reglas**  
El juego Invocation utiliza mazos de 38 cartas y mecánicas basadas en dados para la invocación. Las partidas duran 40 minutos con condiciones de victoria al alcanzar el nivel 8\.

**Arquitectura y desarrollo**  
Fabio Argañaraz configuró un repositorio en GitHub para estructurar los recursos y desarrollar una versión single-player offline en 2 semanas. El juego se desarrollará en formato web adaptado a Android.

**Monetización y marketing**  
Se implementará un modelo de monetización basado en anuncios no invasivos y campañas publicitarias segmentadas. Las inversiones y ganancias se dividirán en partes iguales del 50 por ciento.

### **Decisiones**

## **Acordada**

* **Inglés como núcleo idiomático del proyecto** Se acordó establecer el inglés como el idioma central del proyecto para simplificar futuras traducciones.  
* **Mazos iniciales para pruebas de desarrollo** Se acordó comenzar el proceso de prueba y desarrollo utilizando los dos primeros mazos del mago y del gladiador.  
* **Versión monousuario offline inicial para pruebas** Se acordó crear primero una versión monousuario offline para validar las mecánicas antes de expandir a otros modos.  
* **Desarrollo inicial de modo contra la IA** Se acordó iniciar el desarrollo con un modo de juego individual contra la inteligencia artificial para validar las reglas antes de incorporar otros modos.  
* **División equitativa de inversiones y ganancias** Se acordó establecer un esquema de distribución de cincuenta y cincuenta por ciento tanto para las inversiones publicitarias como para las ganancias.  
* **Implementación de aplicación para Android** Se acordó desarrollar el juego como una aplicación para Android a partir de una base web convertida con herramientas.  
* **Selección de perspectiva tridimensional superior** Se acordó utilizar una interfaz gráfica con proyección tridimensional desde arriba para el entorno visual del juego.  
* **Entrega de reglamentos y recursos gráficos** Se acordó que Juan Manuel enviará en una semana el reglamento en inglés en Word, las cartas en PNG y los atributos en Word.

### **Próximos pasos**

- [ ] \[Fabio Argañaraz\] Traducir manual: Traducir el manual de reglas del italiano al inglés para establecer el núcleo del contenido.  
- [ ] \[Fabio Argañaraz\] Organizar recursos: Organizar y separar las imágenes de las cartas de los textos y elementos de diseño.  
- [ ] \[Fabio Argañaraz\] Crear banco de imágenes: Crear un banco de imágenes con los elementos gráficos necesarios para las cartas.  
- [ ] \[Elena\] Compartir Gemini Pro: Revisar la cuenta familiar de Gemini Pro para intentar agregar a Juan Manuel Rios como miembro.  
- [ ] \[Juan Manuel Rios\] Enviar materiales: Traducir los reglamentos y los atributos de las cartas del italiano al inglés y enviarlos en formato Word, junto con las imágenes de las cartas en formato PNG.  
- [ ] \[Juan Manuel Rios\] Compartir referencia: Enviar por WhatsApp el enlace al juego de referencia para que Fabio lo visualice como guía gráfica.  
- [ ] \[Fabio Argañaraz\] Desarrollar repositorio: Desarrollar el repositorio y la estructura inicial del juego para implementar las mecánicas básicas.  
- [ ] \[Fabio Argañaraz\] Crear prototipo: Implementar un modo single player con dos mazos iniciales para probar la jugabilidad y la IA.  
- [ ] \[Juan Manuel Rios\] Enviar reglas: Redactar y enviar las reglas del proyecto en inglés.  
- [ ] \[Fabio Argañaraz\] Armar arquitectura: Desarrollar una arquitectura preliminar basada en las reglas recibidas.  
- [ ] \[Fabio Argañaraz\] Compartir grabación: Compartir la grabación de la reunión con el interlocutor.

### **Detalles**

**Presentación y Uso de Herramientas de Inteligencia Artificial**: Fabio Argañaraz menciona el uso de Gemini para registrar notas de la reunión ([00:00:03](#00:00:03)). Juan Manuel Rios presenta a Elena como la persona colaboradora en la traducción del libro y apoyo en el desarrollo ([00:02:47](#00:02:47)). Asimismo, los participantes conversan sobre el uso compartido de cuentas de Gemini Pro ([00:01:28](#00:01:28)).

---

**Origen y Mecánicas de Balance del Juego Invocation**: Juan Manuel Rios explica que el libro y el juego surgieron a partir de un sueño, estructurando mazos, arquetipos y estrategias ([00:04:10](#00:04:10)). Se analiza el equilibrio de las cartas, destacando que el mazo de las amazonas posee una alta potencia similar al dragón de Kaiba en Yu-Gi-Oh, y Juan Manuel Rios evalúa la implementación de un modelo de pago para adquirirlo ([00:05:07](#00:05:07)). Adicionalmente, Juan Manuel Rios organiza pruebas físicas con pequeñas comunidades para comprobar las reglas y el balance general ([00:06:06](#00:06:06)).

---

**Componentes y Estructura de las Cartas**: Juan Manuel Rios expone la presentación comercial que abarca el libro, las cartas físicas prototipo y las cartas en línea, especificando la existencia de tres categorías fundamentales: héroes dorados, power up y alineadores ([00:07:11](#00:07:11)). Cada mazo cuenta con treinta y ocho cartas, totalizando ciento once unidades, las cuales incluyen comodines denominados mapas del héroe ([00:09:45](#00:09:45)). Fabio Argañaraz plantea la conveniencia de diseñar reveses diferentes para cada mazo, pero Juan Manuel Rios aclara que el reverso debe mantenerse uniforme para permitir la mezcla entre distintos mazos ([00:10:53](#00:10:53)).

---

**Dinámica, Duración y Temática de los Mazos**: Las partidas de Invocation demandan entre treinta y cuarenta minutos de duración ([00:11:52](#00:11:52)). Los mazos presentan temáticas variadas, incluyendo el mazo del mago vinculado al niño, el mazo de las amazonas conformado por personajes femeninos con juguetes masculinos, y el mazo de gladiadores inspirado en la cultura romana y las bestias ([00:12:52](#00:12:52)). La disposición espacial comprende una zona de combate, un repositorio denominado arca en reemplazo del cementerio, y espacios específicos para héroes, power up y alineadores ([00:15:14](#00:15:14)).

---

**Reglas de Invocación y Condiciones de Victoria**: Durante cada turno se arrojan dos dados, donde el dado azul determina la cantidad de invocaciones permitidas, mientras que el dado rojo fija el nivel mínimo exigido para la primera invocación ([00:17:18](#00:17:18)). La condición fundamental para obtener la victoria consiste en que un jugador alcance el nivel ocho mediante una secuencia progresiva de cartas ([00:18:23](#00:18:23)).

---

**Filosofía del Juego y Superación de Creencias Limitantes**: Juan Manuel Rios detalla que la filosofía de Invocation se fundamenta en alinear la palabra y los pensamientos para materializar el destino ([00:19:31](#00:19:31)). El proyecto pretende desafiar creencias limitantes personales asociadas al tiempo disponible y a la desvalorización de actividades creativas ([00:21:58](#00:21:58)). Fabio Argañaraz y Juan Manuel Rios reflexionan sobre la influencia de las limitaciones contextuales de la vida cotidiana en la concreción de proyectos personales ([00:20:54](#00:20:54)) ([00:23:08](#00:23:08)).

---

**Simulación de Turno y Resolución de Datos Rojos**: Juan Manuel Rios desarrolla una simulación del turno inicial extrayendo ocho cartas y lanzando los dados, ilustrando la función restrictiva inicial del dado rojo y el empleo de cartas alineadoras, como el regalo del unicornio, para alterar los valores ([00:25:16](#00:25:16)). Las dinámicas de combate permiten destruir los héroes del oponente para forzar retrocesos y reactivar las restricciones del dado rojo ([00:31:08](#00:31:08)).

---

**Mecánicas Defensivas y Restricciones por Civilización**: El juego contempla cartas defensivas de carácter permanente que bloquean ataques bajo supuestos específicos o resguardan a los héroes de menor nivel ([00:34:48](#00:34:48)). Las restricciones asociadas al tipo de héroe y a la civilización previenen la ejecución de combinaciones abusivas entre distintos mazos ([00:37:22](#00:37:22)).

---

**Preparación de Recursos y Traducción de Documentación**: Fabio Argañaraz señala que el manual de reglas redactado en italiano será traducido inicialmente al inglés para consolidar la base del desarrollo técnico ([00:39:48](#00:39:48)). Juan Manuel Rios se compromete a suministrar las imágenes de las cartas sin texto en formato PNG junto con los textos correspondientes por separado ([00:41:07](#00:41:07)) ([00:45:43](#00:45:43)). Se acuerda iniciar las pruebas operativas utilizando el mazo del mago y el mazo del gladiador debido a su menor complejidad ([00:47:02](#00:47:02)).

---

**Configuración del Repositorio y Arquitectura del Proyecto**: Juan Manuel Rios abre una cuenta en GitHub empleando la dirección de correo electrónico invocationverse@gmail.com ([00:48:11](#00:48:11)). Fabio Argañaraz configura un repositorio destinado a estructurar las carpetas de documentación y recursos artísticos, garantizando la uniformidad visual en los diseños de las cartas ([00:50:06](#00:50:06)) ([00:52:25](#00:52:25)).

---

**Ventanas de Respuesta, Bluf y Estrategia de Desarrollo**: Fabio Argañaraz y Juan Manuel Rios debaten la necesidad de incorporar intervalos de espera para habilitar respuestas o tácticas de engaño por parte del oponente, asemejando la experiencia digital a la modalidad física ([00:53:45](#00:53:45)). Fabio Argañaraz sugiere programar inicialmente una versión single-player offline durante las primeras dos semanas para validar las mecánicas antes de proyectar un modelo PvP o un modo historia ([00:57:00](#00:57:00)).

---

**Dinámica de juego y estrategia de inicio**: Juan Manuel Rios y Fabio Argañaraz discuten sobre la incorporación de publicidades en el modo historia en comparación con las partidas multijugador competitivas, donde interrumpen la jugabilidad. Tomando como referencia los lanzamientos iniciales individuales de Yu-Gi-Oh, Fabio Argañaraz propone iniciar con un modo exclusivo contra la inteligencia artificial para validar las reglas y depurar errores antes de incorporar una modalidad de historia o enfrentamientos entre jugadores ([00:58:16](#00:58:16)). Juan Manuel Rios coincide con este planteamiento de desarrollo progresivo ([00:59:30](#00:59:30)).

---

**Cronograma de desarrollo y planes de inteligencia artificial**: Fabio Argañaraz calcula necesitar dos semanas utilizando el dispositivo J9 Pro para armar la primera iteración funcional del juego ([01:00:40](#01:00:40)). Para acelerar el proceso, Fabio Argañaraz describe la opción de actualizar la suscripción de inteligencia artificial a un plan superior que cuesta 120,000 pesos o a una alternativa que triplica la capacidad ([01:03:35](#01:03:35)). Juan Manuel Rios indica que no existe urgencia por una fecha de entrega navideña, permitiendo coordinar el ritmo de trabajo según las demostraciones de avances ([01:05:15](#01:05:15)).

---

**Estrategia de marketing y modelo de inversión económica**: Juan Manuel Rios advierte sobre la necesidad de conseguir descargas y monetización, comparando el proceso con la publicación previa de un libro que requirió campañas de difusión. Fabio Argañaraz propone implementar campañas publicitarias segmentadas mediante Google Ads y Facebook para impactar al público objetivo ([01:06:11](#01:06:11)). Ambas personas acuerdan un esquema de aportes y ganancias dividido en partes iguales del cincuenta por ciento para la inversión y los retornos ([01:07:26](#01:07:26)).

---

**Selección de plataforma tecnológica y modelo de monetización**: Fabio Argañaraz explica el uso de tecnologías de desarrollo web respaldadas por modelos de inteligencia artificial entrenados en códigos preexistentes. El videojuego se desarrollará en formato web y se adaptará a Android, debido a que las aplicaciones móviles dificultan el bloqueo de publicidades mediante servidores de nombres de dominio, asegurando la rentabilidad ([01:09:51](#01:09:51)). Fabio Argañaraz detalla un esquema de monetización basado en anuncios no invasivos vinculados al progreso de campaña, recuperación de salud y obtención de monedas adicionales ([01:11:07](#01:11:07)).

---

**Diseño gráfico y interfaz visual de la arena**: Juan Manuel Rios muestra opciones de diseño para el escenario de juego en formato bidimensional plano y proyección tridimensional. Fabio Argañaraz prefiere una perspectiva tridimensional inclinada desde arriba similar a juegos de cartas como Magic, y comparte un enlace de referencia de una demostración gráfica previa ([01:14:37](#01:14:37)) ([01:20:29](#01:20:29)). Juan Manuel Rios solicita dicho enlace a través de WhatsApp y destaca la funcionalidad de visualizar las descripciones completas de las cartas mediante clics ([01:18:15](#01:18:15)) ([01:20:29](#01:20:29)).

---

**Requisitos de entrega y restricciones de tiempo**: Juan Manuel Rios se compromete a entregar los materiales en un plazo mínimo de una semana, incluyendo el reglamento en inglés en formato Word, imágenes de cartas en formato PNG sin texto, y un documento de texto separado con los atributos de las cartas en Word ([01:22:13](#01:22:13)). Fabio Argañaraz advierte limitaciones temporales durante marzo y abril motivadas por una mudanza obligatoria derivada de la venta del departamento por parte de los herederos de la propiedad ([01:23:43](#01:23:43)).

---

**Simulación de reglas y antecedentes de colaboración previa**: Juan Manuel Rios relata que Elena realizó simulaciones de reglas mediante Antigravity utilizando un reglamento en italiano, logrando identificar mazos, detectar errores de diseño y evaluar enfrentamientos ([01:26:09](#01:26:09)). Juan Manuel Rios acepta enviar la documentación traducida al inglés para que Fabio Argañaraz desarrolle la arquitectura del sistema ([01:27:11](#01:27:11)) ([01:29:23](#01:29:23)). Adicionalmente, ambas personas repasan su trayectoria conjunta y su decisión de desvincularse del Colegio de Ingenieros debido al costo de las cuotas anuales frente al escaso uso de los servicios ([01:28:16](#01:28:16)).

*Revisa las notas de Gemini para asegurarte de que sean precisas. [Obtén sugerencias y descubre cómo Gemini toma notas](https://support.google.com/meet/answer/14754931)*

*Cómo es la calidad de **estas notas específicas?** [Responde una breve encuesta](https://google.qualtrics.com/jfe/form/SV_5bXzKQfylMIhSXc?confid=3c6U2pcQvOu3H61OzBXmDxIOOAIIigIgABgFCA&detailLevel=standard&hasImages=False&entryPoint=footerMain&isGoogler=False&lang=es-US) para darnos tu opinión; por ejemplo, cuán útiles te resultaron las notas.*

nov 26, 2026

## **Reunión del 26 nov 2026 a las 15:03 GMT-03:00 \- Transcripción**

### **00:00:03** {#00:00:03}

**Fabio Argañaraz:** Bien. Ah,

**Juan Manuel Rios:** Ah,

**Fabio Argañaraz:** mira,

**Juan Manuel Rios:** bien, bien.

**Fabio Argañaraz:** tiene Gine que toma toma notas también.

**Juan Manuel Rios:** Uh, después me pasa la minuta de la reunión. Copado eso, che.

**Fabio Argañaraz:** Sí, está tiene de todo ahora el Gemini disponible en español. Que dice, puedo hacer preguntas a Gemina acá de lo que vamos hablando también.

**Juan Manuel Rios:** Genio. Y y habla con voz de humano, digamos. A ver, hacele una pregunta.

**Fabio Argañaraz:** No sé, eh, a ver, pero lo que pasa es que tampoco hablamos nada como

**Juan Manuel Rios:** Preguntale qué es el género realismo mágico en literatura. Ah, capaz que te responde contexto, no más, ¿no?

**Fabio Argañaraz:** Pero vos podés ver eso no le pregunté.

**Juan Manuel Rios:** Eh, ah, ahora porque me estás con eh compartiendo no más. El religijo mágico, un género literario. Sí, sí, sí. Eh, tesoroi. Ah, dice que está en la sala de espera.

**Fabio Argañaraz:** Ah, ahí está. La Ahí está.

### **00:01:28** {#00:01:28}

**Juan Manuel Rios:** Bueno,

**Fabio Argañaraz:** A ver. Sí, la admití, pero Ah,

**Juan Manuel Rios:** ahí está, ahí está.

**Fabio Argañaraz:** ahora sí. Hola,

**Elena:** Hola.

**Fabio Argañaraz:** buen chorno. Buenas noches. No, que qué hora es

**Elena:** Puede escuchar bien.

**Fabio Argañaraz:** ahí te escucho. Sí. Ah, creo que tiene traductor acá abajo. A ver,

**Elena:** Oh, mejor,

**Fabio Argañaraz:** traducir.

**Elena:** mejor.

**Fabio Argañaraz:** ¿En qué llama quieres escuchar la traducción? Qué raro. Pero sí tiene acá.

**Juan Manuel Rios:** Es porque Luis tiene a Gemin Pro.

**Elena:** Ah, sí, yo también. Pero pemos Ah,

**Juan Manuel Rios:** Yo soy el único que no tengo.

**Elena:** sí, sí, sí.

**Fabio Argañaraz:** Ah, pero eh ahora tiene va. Yo tengo el eh Sí, el pro el pro eh tiene para compartir entre familiares.

**Juan Manuel Rios:** Ah,

**Elena:** Ah.

**Juan Manuel Rios:** qué copado.

**Elena:** Ah, también bien, bien. Ah, lo vamos a hacer. Sí, sí.

**Juan Manuel Rios:** Tanto tesoro se proba tre puntini a registrar telas con la con la countido cos no quier Fabio.

### **00:02:47** {#00:02:47}

**Elena:** Eh, ya veo la el recording.

**Juan Manuel Rios:** Ah, okay,

**Elena:** Ah,

**Juan Manuel Rios:** okay, perfecto, perfecto.

**Elena:** sí.

**Juan Manuel Rios:** Okay.

**Elena:** Bueno,

**Juan Manuel Rios:** Bueno,

**Fabio Argañaraz:** Claro, acá eh, a ver, ahí te paso, pero no sé si lo podrás ver.

**Elena:** hay nieve.

**Fabio Argañaraz:** Es mi fondo ficticio. Ahí, eh, dice my account.google.com/family y ahí podés agregar barr detail, supongo que es. Y ahí podés agregar miembros a tu a tu cuenta de Gemin Pro,

**Juan Manuel Rios:** de una.

**Fabio Argañaraz:** si es que tenés ahí lo puedes compartir a a Juan.

**Elena:** Ah, bien, bien. Ah, lo voy a ver. Gracias. Muy gracias.

**Juan Manuel Rios:** Me lo copio ya no más.

**Fabio Argañaraz:** Sí, está buenísimo eso. Por apagas solo por familia.

**Juan Manuel Rios:** Bueno,

**Fabio Argañaraz:** Bien. Eh,

**Juan Manuel Rios:** bueno, la presentación de Invocation Elena ya la conoce, así que bueno, ella, como te decía,

**Elena:** Aguras

**Juan Manuel Rios:** es mi mano derecha que me ayudó con la traducción del libro y me ayudó básicamente a a creer, ¿no?, que que sí se podía hacer porque bueno, tenía muchos límites internos para decir, "No, viste, hay que hacer otra cosa más más segura." Y bueno,

### **00:04:10** {#00:04:10}

**Juan Manuel Rios:** ella siempre me me incentivó a creer en mis sueños y ah, porque yo no te dije todo este libro lo nació como un sueño. No sé si te había contado, Fabio, yo soñé toda todo lo que está escrito en el libro, lo soñé, o sea, tuve que escribir lo que había soñado nada más. O sea, fue fue bastante fácil en ese punto de vista.

**Fabio Argañaraz:** Ah, buenísimo.

**Elena:** Vale.

**Fabio Argañaraz:** tenía todo.

**Juan Manuel Rios:** Las cartas, por ejemplo, sí, sí, por ejemplo, en el sueño no se ven todas las cartas, pero se ven los mazos, los arquetipos, las estrategias y bueno, ya sabiendo eso y las aventuras, ya después sí me puse a crear carta por carta, a ver qué funcionen, los mecanismos, etcétera. Así que bueno,

**Elena:** Bueno,

**Juan Manuel Rios:** si quieres te yo preparé una presentación y te

**Fabio Argañaraz:** En el sueño estaba balanceado el juego, ¿no? Había un mazo queaba todo.

**Elena:** muy profesional, muy formal.

**Fabio Argañaraz:** Ah.

**Elena:** Eh,

**Juan Manuel Rios:** eh bueno, la historia, bueno, si después lees el libro, ¿viste?

### **00:05:07** {#00:05:07}

**Juan Manuel Rios:** También se puede comprar con ebook, que no es muy costoso. Eh, es como Yugi, hay un mazo que es muy abusivo y de los tres mazos que creé de las pruebas que hicimos, eh, por ejemplo, yo le di ese mazo lo eligió Elena porque es del personaje femenino. Es muy overpower, pero en la historia es así también porque es el mazo de la campeona que es invencible, digamos. O sea,

**Elena:** Ok.

**Juan Manuel Rios:** y bueno, ahí desde el balance del juego uno dice, "Pero bueno, yo me compro ese mazo y les gano a todos." Eh,

**Fabio Argañaraz:** Todos van a querer usar eso.

**Juan Manuel Rios:** bueno, e viste, ya se puede hacer tipo pay to win, tipo que le pones un precio a ese mazo y si lo pagas te lo compras y ya está.

**Fabio Argañaraz:** Claro, pero podés va si es un juego, si va a ser un juego online, bueno, sé que también está el físico, pero podés balancear en un juego online. en las cartas, a diferencia del físico que, bueno, ya una vez que imprimiste la carta, ya ya está, quedó rota para siempre.

### **00:06:06** {#00:06:06}

**Juan Manuel Rios:** Sí, sí, sí, sí. El tema del balance es una cosa muy importante también dentro de la historia de Invocation y sí, estoy completamente de acuerdo. Por eso pienso que también yo ahora estoy organizando, ¿viste? con pequeñas comunidades de personas que jueguen el formato físico de hacer el testing para ver primero que

**Elena:** Primero,

**Juan Manuel Rios:** entiendan las reglas, que puedan jugar y que les guste, digamos, y que el juego sea más o menos balanceado. Yo con Elena jugamos, ya probamos todos los mazos, digamos, los tres mazos, distintas combinaciones y está balanceado, pero claramente el el deck de las amazonas, digamos, es es el más fuerte, pero si lo comparas con Yugi también, por ejemplo, viste que estaba Kaiba, no sé si viste el anime, que tenía los tres dragones desde el principio y andá a ganarle a eso, digamos, solo Yugi lo podía hacer, o sea, no me parece que sea una cosa muy rota, pero sí te marca un dominio, claro, digamos que es parte del juego. Así que bueno, eh Elena, no sé si tenía que hacer otras cosas.

### **00:07:11** {#00:07:11}

**Juan Manuel Rios:** Yo ahora hago la presentación que ella ya conoce y después eh se puede unir de

**Elena:** Okay,

**Juan Manuel Rios:** nuevo para la las la parte tuya o o directamente le paso la

**Elena:** bien,

**Juan Manuel Rios:** grabación.

**Elena:** muy bien. Gracias.

**Fabio Argañaraz:** la gración

**Elena:** Adop.

**Juan Manuel Rios:** Bueno,

**Fabio Argañaraz:** poco.

**Juan Manuel Rios:** yo puedo eh compartir mi

**Elena:** M.

**Juan Manuel Rios:** pantalla, ¿no?

**Fabio Argañaraz:** Sí, te debería.

**Juan Manuel Rios:** Veamos. Bueno, eh, presentación, ¿la ves?

**Fabio Argañaraz:** Ah, sí, ahí se ve.

**Juan Manuel Rios:** Eh, ¿la ves todavía? Así, ¿no?

**Fabio Argañaraz:** Sí, sí, ahí se ve.

**Juan Manuel Rios:** Bueno, eh, esto es Invocation, por ahora es el libro que ya está publicado, las cartas físicas, que son prototipos nada más, y las cartas online, que es el el tema de hoy, ¿no? Bueno, el libro, estos son los personajes, como te decía, eso de las tres generaciones. Hay básicamente tres personajes que que juegan el juego, que son el niño, su papá, que sería el adulto, y la campeona, que sería la joven adolescente,

### **00:08:31**

**Fabio Argañaraz:** He.

**Juan Manuel Rios:** digamos. Y también se, como te digo, el libro no habla solo del juego, también explora temas como la familia, las mascotas, la relación con la naturaleza. Este personaje, por ejemplo, que se ve acá es la corporación de que crea el juego, que se ven todos los problemas de ventas, de marketing, de estrategias. También el libro explora esa parte de del mundo de las finanzas, negocios, etcétera, a través del juego. O sea, que el libro, como te decía, es un es una cosa donde uno va a encontrar muchas cosas además del juego, pero el tema que nos compete hoy, digamos, es el juego y las cartas, ¿no? Así que voy a ir directo al grano. Eh, estas son las cartas. Como se puede ver, hay tres tipos de cartas, como en Yu-Gi-Oh, digamos, las cartas de héroes, que son estas, las doradas, las cartas de estas se llaman power up, que les dan poderes al o protegen a los héroes y te dan ventaja. Y las cartas estas se llaman alineadores porque es un juego de cartas y dados, o sea, vos tenés que tirar el dado y esto te permite modificar el resultado de los dados a tu favor.

### **00:09:45** {#00:09:45}

**Juan Manuel Rios:** Esas son los tres tipos de cartas básicas. Y bueno, antes de ver el mensaje de Invocation, yo te quería compartir también, por ejemplo, eh todos estos que son los archivos ya para imprimir las cartas en formato físico, ¿no? Es la la presentación y cada mazo tiene 38 cartas, eh, que algunas son repetidas, o sea, no es que es 38\* 3, son 111 cartas en total. Si las conté bien, pero aproximadamente ese es el número. Por ejemplo, este es el mazo del mago, que sería del niño. Y estas son las cartas que tiene. Por ejemplo, acá se ven repetido, repetido. Eh, este sería su mazo. Ahí se ven las los power up y los alineadores. Y también hay cada mazo tiene una un mapa del héroe que son como los comodines, ¿viste? Cuando jugas quién quiere ser millonario, que te dan cuatro comodines, que lo puedes usar una vez nada más cada uno. Bueno, es similar, ¿eh? Y este es el reverso de la carta.

### **00:10:53** {#00:10:53}

**Juan Manuel Rios:** Ese es el de los magos.

**Fabio Argañaraz:** Todas las Todas los masos tienen el mismo reverso.

**Juan Manuel Rios:** Este es el Todas las cartas son tienen este reverso que dice invocation trading car game. Es como la parte de atrás de las cartas en general, ¿viste?

**Fabio Argañaraz:** No estaría mejor que cada mazo tenga su propio reverso.

**Juan Manuel Rios:** No, porque en realidad vos si querés te podés comprar los tres mazos y los mezclas y te creas uno propio que sea una mezcla de los tres. O sea,

**Fabio Argañaraz:** Ah, puedes mezclar.

**Juan Manuel Rios:** eh, sí, sí, como las cartas de Yugi, digamos. Vos te comprás un mazo y si quieres después te comprás otro y y usas las cartas que a vos te sirven y las otras las dejas. O sea, por eso es que todas las cartas, independientemente del mazo al que pertenezcan, tienen que ser iguales el reverso, porque después van a haber también más mazos y más expansiones y y bueno, tienen que tener ese atributo en común por ahora. Después se puede ver, obviamente.

### **00:11:52** {#00:11:52}

**Juan Manuel Rios:** Este es el de las Amazonas. Acá se

**Fabio Argañaraz:** Después puedes sacar otro reverso que es un una nueva versión que es incompatible con la anterior.

**Juan Manuel Rios:** de eso también es una cosa que estamos viendo en el testing, porque el juego en sí mismo es difícil. Ahí cuando te te te dic te comparta la filosofía de Invocation, vas a ver que, por ejemplo, si vos querés un juego de la previa del bar para jugar en 5 minutos, ¿viste? No, jug al uno, no, no jugués esto porque se requiere más tiempo y pensar más. Eh, y entonces ahí estamos viendo, hay distintas modalidades de jugarlo,

**Fabio Argañaraz:** ¿Cuánta tardan? ¿Por qué?

**Juan Manuel Rios:** pero a mí no me cómo

**Fabio Argañaraz:** ¿Cuánto tarda una partida de de invocation?

**Juan Manuel Rios:** y las primeras partidas tardan como mínimo media hora hasta que vos te familiarizás con las reglas, los movimientos y todo eso, ¿viste? Media hora, 40 minutos.

**Fabio Argañaraz:** Y las partidas de Yui no no duraban más o menos. Ah, bueno, ese día jugamos con un montón, así que no sé cuánto cuál es

### **00:12:52** {#00:12:52}

**Juan Manuel Rios:** Sí, pero Yugi, por ejemplo, si vos si vos ya sabés jugar, las partidas duran 20 minutos. Si no sabés, puede durar, sí, media hora, 40\. Sí. O sea, lo mismo, lo mismo.

**Fabio Argañaraz:** Amén.

**Juan Manuel Rios:** Bueno, estas son las cartas de las amazonas que están mezcladas con soldados de juguete. Eh, también tienen mercante. Es un mazo femenino y donde los hombres son solo juguetes, o sea, a las feministas les va a encantar, ¿viste? Los hombres no tienen ninguna función de de poder ni de protección, ni siquiera de reproducción. Eh, son solo juguetes.

**Fabio Argañaraz:** Solo hay un marcante.

**Juan Manuel Rios:** Sí, es el es el único que que procrea, pero es viejo, o sea, que tampoco sirve mucho. Bueno, y este es el de los gladiadores, que sería el del padre, el del adulto. E usa bestias y gladiadores romanos, digamos. Está muy inspirado en esa cultura. e en las armas de los gladiadores. Es el típico héroe tipo gladiador la película, ¿viste?

### **00:14:06**

**Juan Manuel Rios:** Muy muy así de común, digamos,

**Fabio Argañaraz:** Sí.

**Juan Manuel Rios:** un personaje como que que siempre hay un héroe en las historias. Entonces, tenemos un héroe, un mago y una heroína amazona. Eh, de las este sería como acá acá se ven un poco las propiedades de las cartas, ¿sí? el nombre, el símbolo de héroe o hero, el nivel, la fuerza, similar a Yu-Gi-Oh, ¿no? El tipo, este es un guerrero, por ejemplo, la civilización, o sea, a quién defiende, en este caso, a los romanos y la descripción o los efectos, si tien algunos tienen efectos, otros no. Eh, esta es el Power App, nombre de la carta, símbolo de Power App. Este, por ejemplo, te dice si dura un turno o dura para siempre. la descripción, el alineador, nombre de la carta, el símbolo de alineador y la descripción del efecto. Ah, bueno, acá era para ver un ejemplo de cadenas, que eso se puede ver más adelante. Y este sería como la la zona donde se el, ¿no?,

### **00:15:14** {#00:15:14}

**Fabio Argañaraz:** Ah.

**Juan Manuel Rios:** que sería una arena tipo como un coliseo de gladiadores. Eh, acá tenés el mazo, acá tiras los dados, este es el arca que sería como el cementerio. Acá viene el mapa del héroe que son los cuatro comodines, los bichos.

**Fabio Argañaraz:** Arca de cementerio en Arca de cementerio en italiana.

**Juan Manuel Rios:** Sí, no arca es como el arca de Noé, ¿viste? es un repositorio. Eh, yo lo llamé arca porque no no quería llamarlo cementerio porque representa es como en la mitología en la que está inspirado esto que es druida nórdica, eh, cuando un alma muere eh entra en un barco y el heraldo, que sería el heraldo, es el que lo lleva en ese en ese mar espiritual hasta hasta el lugar de las almas, ¿viste? Pero antes, mientras está en ese viaje puede volver. Por eso es similar el el concepto es como un limbo temporal que hasta que no llegue a destino puede revivir, digamos. Ese sería el concepto. O sea, es como cementerio, pero lo llamé arca.

### **00:16:26**

**Fabio Argañaraz:** C'est

**Juan Manuel Rios:** eh map mapa que son los comodines. Acá van los héroes en estas tres columnas y acá van los powerups y alineadores que son compartidos. Como puedes ver, yo tengo estos tres, el oponente tiene estos tres y estos son para ambos, digamos. O sea, que también es como una gestión de de recursos, como el ajedrez, ¿viste? Que tenés que luchar por dominar el centro. Similar a eso, digamos. Em,

**Fabio Argañaraz:** Claro. O sea,

**Juan Manuel Rios:** ¿cómo se juega? Ah,

**Fabio Argañaraz:** que si yo si yo pongo dos cosas en ese área del medio,

**Juan Manuel Rios:** bueno, ya vamos a llegar.

**Fabio Argañaraz:** vos ya no puedes poner ahí.

**Juan Manuel Rios:** Puedo poner encima, pero eso tiene pros y contras, digamos. Eh, cuando uno pone encima anula todo lo que está abajo, pero si yo pongo encima,

**Fabio Argañaraz:** En el momento que se escucha

**Juan Manuel Rios:** después vos ponés otro encima y me cagas. Es como que el que juega la última carta gana, ¿viste?

### **00:17:18** {#00:17:18}

**Juan Manuel Rios:** Pero vos no vas a saber nunca cuál es la última porque no sabes la mano que tiene el otro. Eh, bueno, ¿y qué más tenemos?

**Fabio Argañaraz:** dados.

**Juan Manuel Rios:** Como todos los turnos tiras dados. Sí, sí.

**Fabio Argañaraz:** Cada uno tira uno o dos.

**Juan Manuel Rios:** Cada uno tira dos, que es uno rojo y uno azul. Eh, el rojo te dice cuántas e el azul te dice cuántas invocaciones vas a poder hacer en ese turno. Viste que en Yu-Gi-Oh puedes hacer solo una normal y después muchas especiales, pero ya eso se fue al c\*\*\*\*\*. Entonces, acá vos tirass cada turno del azul, te si te dice cuatro, ese turno podés hacer hasta cuatro y no más. Y el rojo te dice con cuál nivel empezás, porque cada héroe tiene un nivel y vos para ponerlos en las columnas, por ejemplo, una columna que está vacía, tenés que empezar sí o sí por el nivel uno. Después, una vez que tenés eso, puedes poner encima de ese el nivel dos y si no lo tenés, no podés continuar, pero podés crear la otra columna empezando del nivel uno.

### **00:18:23** {#00:18:23}

**Juan Manuel Rios:** O sea, por ejemplo, si vos tenés eh acá uno te sale el rojo y tres el el azul, vos podés poner uno de nivel uno acá, uno de nivel uno acá, uno de nivel uno acá o podés poner, si tenés en la mano uno de nivel uno, encima uno de nivel dos y y encima uno de nivel tres. Y cuando un jugador llega a nivel 8o, o sea, cuando hace 1 2 3 4 5 6 7 8 tipo escalera, se termina el juego y gana ese jugador. Esa es la regla básica.

**Fabio Argañaraz:** Ah.

**Juan Manuel Rios:** Eh, ¿qué más? Después esto sería un layout provisorio, ¿no? Si lo queremos ver en dos dimensiones. Es lo mismo, pero se ve de arriba y se vería así. Y bueno,

**Fabio Argañaraz:** Hm.

**Juan Manuel Rios:** ahora viene una de las partes más importantes para mí, que es eh cuál es la filosofía, ¿no?, de invocation, más allá de que a uno le puede gustar o no el juego o la historia como la lee, el mensaje y la convicción de Invocation es un principio de la magia que dice esto.

### **00:19:31** {#00:19:31}

**Juan Manuel Rios:** Alineando nuestra palabra, que sería la invocación, con nuestros pensamientos, que son nuestras creencias, emociones y acciones, podemos realizar nuestro destino. Por eso el libro se llama Los caminos del destino, nuestros sueños y deseos. Eh, a mí me gustaría, por ejemplo, que todas las personas que forman parte del equipo creativo de de Invocation compartan esta esta creencia, digamos. Vos, por ejemplo, la compartís.

**Fabio Argañaraz:** Sí, no sé quién no no comparte que no aliñé. Tendría que ser un mentiroso compulsivo.

**Juan Manuel Rios:** No sé, porque, por ejemplo, hay mucha gente que piensa, por ejemplo, ¿no?, que que la vida es así, el mundo es así, la economía es así, los gobernantes son así y uno puede hacer solo lo que pueda que como que el destino depende de los otros, ¿no? de la gente que tiene más poder en en teoría, como vos decís, "No, yo estoy en un país que tiene estos políticos y entonces no me dejan o estas reglas, ¿viste?" Pero si vos creés que vos podés, que vos sos muy capaz y más allá de las reglas que te dé un país, una economía, un trabajo o lo que sea, que vos podés elegir el lo que haces con tu vida,

### **00:20:54** {#00:20:54}

**Fabio Argañaraz:** que tu sueño sea ilegal en ese país.

**Juan Manuel Rios:** te vas a un a otro país donde tu sueño sea legal y ya está, digamos.

**Fabio Argañaraz:** Como que no sé, nací árabe y mi sueño es andar sin velo, pero en este país no se puede andar sin velo, me matan.

**Juan Manuel Rios:** Claro,

**Fabio Argañaraz:** ¿Qué voy a hacer?

**Juan Manuel Rios:** pero te puedes ir de país o o podés cambiar tu deseo, digamos, siempre tenés la opción. Bueno, si compartís esto, estamos red de acuerdo. Es muy importante, por ejemplo, las personas que me están ayudando con la difusión del juego y del libro, eh, también comparten esto y para mí es muy importante porque si no es como que vos lo ves, bueno, tengo que hacer un videojuego y ya está y para mí significa mucho más que eso. Bueno,

**Fabio Argañaraz:** Pero o sea,

**Juan Manuel Rios:** y

**Fabio Argañaraz:** justamente nace ahí de de tu sueño y de tu y de tu deseo de toda la vida de de jugar juegos de carta y bueno y justamente como decías nace de tu sueño,

### **00:21:58** {#00:21:58}

**Juan Manuel Rios:** sí nace de mis sueños

**Fabio Argañaraz:** todo eso es buenísimo.

**Juan Manuel Rios:** y de mis límites, ¿no? Por eso es eh es siempre invocación versus creencias. Eh, por ejemplo, a mí mi vieja siempre me decía, eh, cómo te gusta perder el tiempo jugando a las cartitas, ¿viste? Nunca lo veo como algo como algo positivo. O lo mismo cuando hacía la música me decía, "Bueno, pero eso es un hobby, eh, dedícate a cosas serias." Y eso eso me quedó muy clavado y y yo ahora quiero quiero hacer de esto una cosa seria, que es lo que lo que estamos haciendo, digamos, para romper esa creencia, para meter una creencia nueva y hacer que funcione. Es un redesafío para mí, pero estoy decidido a hacerlo. Eh,

**Fabio Argañaraz:** Yeah.

**Juan Manuel Rios:** después cada uno, ¿viste? Cada ser humano en su propia vida tiene sus propios desafíos, sus propios límites, su propio némesis. Y bueno, este libro, este juego te ayudan a decidir, ¿no?, qué querés hacer, porque nadie tiene nadie está obligado a aceptar el destino heroico, ¿no?

### **00:23:08** {#00:23:08}

**Juan Manuel Rios:** De remar contra la corriente, cambiar el destino. Mucha gente puede decir, yo estoy feliz con mi trabajo, con mi jefe, con mi vida, con mi casa y y ya está. No, no, no tengo que salir a a cambiar el mundo todos los días, ¿viste? Y está perfecto.

**Fabio Argañaraz:** Claro que también depende mucho de de tu tiempo, de como cómo estás ahí restringido. No sé, capaz que le decía a alguien que está de cajeros de de lunes a domingo y qué vas a hacer.

**Juan Manuel Rios:** Claro.

**Fabio Argañaraz:** Es como el poco tiempo que te queda. ¿Queréser disfrutar otra cosa, no querés hacer un proyecto que para llegar a algún sueño? Es como que si bueno pivo al día.

**Juan Manuel Rios:** Sí, ¿no? Está re bien vivir al eso ya es mucho. Hay hay gente que no puede ni siquiera vivir al día. O sea, to todos los pequeños logros son grandes logros, ¿no? Pero uno le tiene que dar ese valor.

**Fabio Argañaraz:** es irando de poquito.

### **00:24:17**

**Juan Manuel Rios:** Sí, sí, sí, sí, sí, sí. también es eso, ¿no? Eh, otra cosa que te enseña el libro y el juego es que está bien, yo digo, bueno, mi sueño es eh ganar en el primer turno. Se puede, sí se puede, pero es muy difícil. Si vas paso a paso, es más sostenible, digamos,

**Fabio Argañaraz:** Ya se

**Juan Manuel Rios:** o te tiras un olí al principio no te sale y ya perdiste todas las cartas. Después después el otro te coge en tres turnos, digamos. Es como la vida.

**Fabio Argañaraz:** Claro, porque encima acá depende mucho también del del dado cuánto

**Juan Manuel Rios:** depende del dado, o sea, vos podés tener las cartas. Bueno, acá justamente es eso, ¿no? Eh, vamos a simular un primer turno, ¿sí? Y cómo se podría ver más o menos. Eh, bueno, esto yo lo hice con Canva, no es es super provisorio, pero sería así. Uno, eh, el primer turno roba ocho cartas, que serían estas, ¿no?

### **00:25:16** {#00:25:16}

**Juan Manuel Rios:** Y acá una, como están en miniatura, no se entiende nada. Pero, ¿qué necesito yo? Yo el primer turno para iniciar mi columna de invocación, digamos, necesito un monstruo nivel uno y necesito el dado rojo nivel uno. O sea, ya son dos límites que tengo que superar, ¿no? Con con mi magia y con mi poder y con mi convicción. Entonces, ponerle, imaginamos que yo tiro los dados, yo saco ocho cartas, tiro los dados y me sale así, ¿no? El azul tres quiere decir que este turno puedo hacer tres invocaciones y el rojo cuatro, que quiere decir que no puedo llamar monstruos a a no ser que sean del nivel cuatro. Y eso ya está mal porque yo tengo que empezar por el uno. Acá me dice que el cuatro es el mínimo. O sea, este turno ya no puedo hacer nada. Pero como es mi turno, por ejemplo, saco una carta, este sería el mazo. Saco una carta que es esta.

### **00:26:12**

**Juan Manuel Rios:** Y ahora ya tengo nueve cartas. Y ahora yo me tengo que preguntar, ¿tengo un monstruo en nivel uno? Por ejemplo, acá sí tengo uno nivel uno y acá tengo otro. O sea, que puedo llamar al héroe nivel uno. Eh, tengo el dado rojo igual a uno, ¿no? Y entonces, ¿qué puedo hacer? Puedo usar uno de los alineadores, por ejemplo, mira este. La idea sería, ¿no?, que cuando uno le pasa el mouse arriba o le hace clic, que se vea grande acá. Esa sería para para que yo lo pueda leer.

**Fabio Argañaraz:** ¿Qué haga es?

**Juan Manuel Rios:** Entonces acá me dice este se llama regalo del unicornio. Dice, "Cambia el resultado de un dado rojo en uno." O sea, este yo lo juego ahí para la tengo que hacer chiquito de nuevo. Esta me sirve, la meto acá y si el otro no me la caga, porque el otro también puede responder, digamos. Este cuatro se convierte en uno y esta carta que ya lo ¿Cómo?

### **00:27:13**

**Fabio Argañaraz:** El otro te puede responder ahora aunque no sea su turno.

**Juan Manuel Rios:** Sí, sí, sí, porque todas las cartas estas, por ejemplo, las verdes, las puede usar el otro desde su mano. Por ejemplo, hay una carta verde que te dice, "Anula todas las cartas que están abajo y como él la pone encima de la tuya, te caga todas las que están abajo en ese turno. Si no la tiene, bueno, este funciona, digamos, se va al arca y este dado rojo se vuelve uno. Entonces, ya tengo el dado rojo uno y ya tengo el héroe nivel uno. Si digamos que inicio con este, lo pongo acá, ¿sí? O sea, ya hice una invocación, me quedan dos. Ahora, ¿qué puedo hacer? Yo podría hacer, me quedan dos, podría llegar hasta el nivel tres, pero por ejemplo, si ves acá la mano, no tengo nivel 3\. Entonces, ¿qué puedo hacer? Puedo poner el nivel dos. Lo pongo encima y el

**Fabio Argañaraz:** Pero yo entendía que el dado te dice cartas de qué nivel podés invocar o te dice cartas o hasta qué nivel podes subir las cartas que ya tenés puestas.

### **00:28:32**

**Fabio Argañaraz:** te dice la primera vez el dado rojo

**Juan Manuel Rios:** a ver. Amos desde el principio.

**Fabio Argañaraz:** tiene que valer uno. Ah.

**Juan Manuel Rios:** Sí, porque el dado rojo es el límite. Significa, por ejemplo, ¿cuál es el nivel eh mínimo del del héroe que puedes invocar este turno, eso significa el rojo, el nivel mínimo del héroe que puedes del primer héroe que podes invocar este turno. Todo eso están en las reglas que como te dice no las no las traduje, pero te puedo mostrar acá, por ejemplo, mira, estaba justo ahí. Eso, eso es magia. Eh, dado rojo dice límite. El resultado del dado rojo indica el nivel mínimo de tu primer invocación de ese turno. El dado rojo eh influencia solo, digamos, solo afecta a la primera invocación. Después de haber hecho la invocación con éxito, el límite no sirve más para nada, digamos. O sea, solo te limita la primera invocación. Una vez que vos la la haces con con sucesso, ya no es como que ese dado ya no significa nada.

### **00:29:54**

**Juan Manuel Rios:** Sí.

**Fabio Argañaraz:** Ah. Yeah.

**Juan Manuel Rios:** Eh,

**Fabio Argañaraz:** la primera.

**Juan Manuel Rios:** y el dado azul, como te decía, es la cantidad de invocaciones que puedes hacer ese tour. O sea, yo desde que usé, por eso son reimportantes los alineadores, porque si si no no vas a sacar uno siempre y entonces te va, pero una vez que vos ya tenés eso, el uno te cómo

**Fabio Argañaraz:** Cada turn se turn.

**Juan Manuel Rios:** eh sí, pero por ejemplo el comodín te tenés un comodín que te dice eh busca un alineador en el mazo y y agregalo a tu mano. O sea, que si vos querés siempre vas a tener el uno, pero ese poder lo puedes usar solo una vez.

**Fabio Argañaraz:** H

**Juan Manuel Rios:** Entonces, siguiendo la secuencia, yo ya tengo el dado uno porque usé el alineador del unicornio. Entonces, hago uno, una invocación, puedo hacer encima esta. Ya tengo dos invocaciones y me queda una y puedo hacer encima de no encima en otra columna este que es nivel uno y ahí ya hice tres invocaciones empezando con el nivel uno.

### **00:31:08** {#00:31:08}

**Juan Manuel Rios:** Digamos que el turno siguiente digamos que saco de nuevo 43\. Ahora ya no me sirve el uno porque como ya tengo un nivel dos, basta que a este le baje uno, eh, ya puedo poner el tres, el cuatro. O sea, una vez que tenés desarrolladas las columnas, cada vez te frena menos el dado rojo, ¿lo ves?

**Fabio Argañaraz:** Sí, sí.

**Juan Manuel Rios:** Y entonces acá entra la otra parte, eh, la batalla, ¿no? El otro va a poder, si el otro te destruye un héroe, se va y queda el que estaba abajo. A que acá se perdió, pero había uno nivel uno. Sí,

**Fabio Argañaraz:** Ah,

**Juan Manuel Rios:** este se va.

**Fabio Argañaraz:** tiene que ir rompiéndole todos los niveles.

**Juan Manuel Rios:** Claro. Eh, la fuerza de los bichos, de los héroes, sirve porque luchan entre ellos y así el otro te puede forzar a volver al inicio donde el dado rojo te va a frenar mucho, porque cuando ya tenés, por ejemplo, cuando ya tenés un nivel tres y te sale, por ejemplo, el dado rojo cuatro, no te frena nada.

### **00:32:18**

**Juan Manuel Rios:** Cuando ya tenés un nivel cinco y te sale el dado rojo dos, no te frena nada. Pero por eso el otro te va a tratar de destruir todo y hacerte volver al inicio para que te joda mucho el dado rojo, como al principio, digamos.

**Fabio Argañaraz:** ¿Cómo se si el dado tiene se car

**Juan Manuel Rios:** Y ese es el ¿Cómo? ¿Cómo?

**Fabio Argañaraz:** y cómo vas a hacer para llegar al nivel 8 si el lado tiene se

**Juan Manuel Rios:** Porque por ejemplo, como te digo, eh, cuando el cuando el dado este te dice seis, por ejemplo, te dice que el nivel mínimo del monstruo que podés invocar ese turno es seis, pero si vos ya estás en el nivel siete, Yeah. Te falta el ocho y como el seis es el mínimo,

**Fabio Argañaraz:** Ah,

**Juan Manuel Rios:** cuando vos tenés que poner si ocho, ya el dado rojo ya no tiene ningún valor, ninguna ningún límite.

**Fabio Argañaraz:** clar,

**Juan Manuel Rios:** ¿Lo ves?

**Fabio Argañaraz:** claro, claro.

**Juan Manuel Rios:** Como es el mínimo y vos ya estás poniendo 5 6 7 te dice te dice el mínimo cuatro no te limita nada cuando las tus columnas están vacías y te dice el mínimo cuatro sí te limita porque tenés que empezar del uno.

### **00:33:29**

**Fabio Argañaraz:** Bien. Ah, está está mal de

**Juan Manuel Rios:** Y bueno, eso es básicamente. Las batallas sirven para para hacerlo retroceder a tu oponente,

**Fabio Argañaraz:** que

**Juan Manuel Rios:** digamos, y que no llegue al nivel 8 y que el dado rojo le dé mucho dolor de cabeza.

**Fabio Argañaraz:** claro. Pero una vez que uno ya una vez que uno de los dos ya está medio armado, ¿no es medio difícil remontar

**Juan Manuel Rios:** Sí, pero existen cartas sobre todo estos power up que son muy muy muy cagadores. Eh, te puedo mostrar algunos eh, por ejemplo, del mago. Eh, tenés, por ejemplo, este que se llama poder de negación, haría algo así, poder de prohibición. Eh, lo podés activar prácticamente en cualquier momento, también desde tu mano en el turno del otro y te dice que eh niega una carta de power up o alineador y la y la deja sin efecto, digamos. Eh, por ejemplo, tenés eh los mercantes te hacen robar cartas.

**Fabio Argañaraz:** Pero yo decía,

**Juan Manuel Rios:** Sí.

**Fabio Argañaraz:** si el enemigo tiene, no sé, tres cartas nivel cuatro y yo todavía no puedo poner la primera nivel uno.

### **00:34:48** {#00:34:48}

**Fabio Argañaraz:** Cuando yo ponga mi primer uno, mi primer carta nivel uno, el otro no me va a fajar de una.

**Juan Manuel Rios:** te va a fajar de una. Sí, sí, sí.

**Fabio Argañaraz:** Yo tengo mis tres cartas nivel uno y también me va a fajar de una.

**Juan Manuel Rios:** Pero, por ejemplo, para eso existe, ¿dónde está? Existe, había un escudo. Eh, mira este que dice eh frutando sería como aprovechando la casualidad. dice, "Si todos tus héroes, si todos tus héroes alfa, o sea, los que están en la cima, son sin efecto y esta es continua, o sea, dura para siempre. Si todos tus héroes no tienen efecto, tu oponente no puede atacarte, o sea, no te puede atacar y vos podés jugar tranquilo. Entonces, ya la estrategia se se basa en destruir esta carta, digamos.

**Fabio Argañaraz:** M.

**Juan Manuel Rios:** Eh, todos tienen cartas, los otros también. Por ejemplo, la la Amazonas tiene un escudo que vos se lo ponés porque las Amazonas las chiquitas digamos son débiles, pero le pones un escudo que también es permanente, no te la pueden matar y después ya pones encima las grandes, digamos, que son superfuertes.

### **00:36:14**

**Juan Manuel Rios:** Y el gladiador tiene una cosa similar que cuando te matan uno llama a dos, o sea, se beneficia cuando le bajas bichos. Y esas son las tres mecánicas básicas de cada mazo. Este, por ejemplo, te dice que directamente no puedes atacar si sus monstruos no tienen efecto y la mayoría no lo tienen, pero los que tienen te hacen ganar en un turno. La mecánica del Amazona es que solo las primeras son débiles, pero las podés proteger con escudos y después las otras ya son superfuertes. Y la mecánica del gladiador es que son débiles, pero se benefician cuando mueren. Entonces, así más o menos se balancea.

**Fabio Argañaraz:** Bien. Eh, ah, y otra cosita que te quería preguntar, eh, viste que están los tipos y la civilización, creo que me dijiste,

**Juan Manuel Rios:** Sí,

**Fabio Argañaraz:** ¿o a quién sirven?

**Juan Manuel Rios:** sí, sí. Volvemos acá. Sí.

**Fabio Argañaraz:** ¿Y eso para qué sirve?

**Juan Manuel Rios:** Eh, porque los efectos a veces te dicen para restringir un poco el poder, ¿no?

### **00:37:22** {#00:37:22}

**Juan Manuel Rios:** Porque por ejemplo ese escudo que yo te decía, vos se lo como vos te podés comprar cuál ese escudo sirve para las Amazonas, digamos, se llama escudo Amazonas y si no te restringiera que es solo para la civilización de las amazonas, vos se lo pones al mago y como ya muy sucio, ¿entendés?

**Fabio Argañaraz:** Ah,

**Juan Manuel Rios:** te muestro

**Fabio Argañaraz:** y el del tipo de héroe también hay cartas que son solamente para cierto tipo de héroe.

**Juan Manuel Rios:** la mayoría de la de los de los power up son solo para un tipo o solo para una civilización o por ejemplo te dice adhiere un héroe romano, eh, un guerrero romano, perdón, acá no se ve. El tipo sería guerrero en la e la y la civilización romano. Algunas cartas te dice, "Ahiere un guerrero romano de tu mazo a la mano." Porque si no lo dijeras, si dijeras solo adhiere un guerrero, puedes llamar cualquier guerrero. Las amazonas también son guerreras. En el mazo del mago hay un guerrero, pero no para limitar que no sea cualquiera,

### **00:38:28**

**Fabio Argañaraz:** un poco.

**Juan Manuel Rios:** te dice adiere un guerrero romano. O la otra te puede decir un mago celta, porque puede ser un mago. También hay otras civilizaciones como los incas que son magos. Pero no tiene que ser celta, ¿entendés? Es para restringir y que no sea muy abusiva la carta.

**Fabio Argañaraz:** Yeah.

**Juan Manuel Rios:** Bueno, eh me gusta que estás haciendo preguntas porque preguntas con sentido. Eh, no como puedo ir al baño o como después de una hora de hablar. ¿Qué es una invocación?

**Fabio Argañaraz:** Ch. ¿De qué trata el

**Juan Manuel Rios:** Eso te pasa cuando das las clases.

**Fabio Argañaraz:** Sí, profe, eh, una pregunta y si me van mal en el recuperatorio? Paraá, pero todavía no fue ni el primer examen.

**Juan Manuel Rios:** Ya se la veía renegra. El es como ese meme,

**Fabio Argañaraz:** Si te va mal,

**Juan Manuel Rios:** ¿viste?

**Fabio Argañaraz:** si te va mal, hay un integral.

**Juan Manuel Rios:** del bebé que dice,

**Fabio Argañaraz:** Y si me va mal en el integral.

### **00:39:48** {#00:39:48}

**Juan Manuel Rios:** ¿viste?

**Fabio Argañaraz:** ¿Cuánta chance quer?

**Juan Manuel Rios:** Ese ese meme viejísimo de de un de un bebé negro que le están enseñando a leer y dice, "No entiendo nada, mejor aprendo a robar." Bueno, eh esas ahí terminé mi presentación. Si quieres más preguntas hacé, si no ya eh me empezas a explicar vos lo del proceso.

**Fabio Argañaraz:** Eh, no, después lo que te quería consultar era Bueno, más o menos yo necesito tener, bueno, me mostraste ahí que tenés el manual de reglas, así que creo que con eso me voy

**Juan Manuel Rios:** Sí, en italiano, pero lo puedo traducir.

**Fabio Argañaraz:** Claro, eso yo tendría que traducir a generalmente suelo trabajar eh más en inglés, que se trabaja más en inglés la eh y pues

**Juan Manuel Rios:** Sí, de una.

**Fabio Argañaraz:** eh claro y después hacemos toda la parte de traducir.

**Juan Manuel Rios:** Sí, sí. Es mejor que el núcleo sea en inglés porque eso después se traduce a cualquier idioma, ¿no?

**Fabio Argañaraz:** Claro, una vez que tengamos el núcleo en inglés, más fácil después te lo otro.

### **00:41:07** {#00:41:07}

**Juan Manuel Rios:** Perfecto,

**Fabio Argañaraz:** Eh,

**Juan Manuel Rios:** perfecto.

**Fabio Argañaraz:** y bueno, y tendría que ver eh vos tenés las imágenes por aparte y esas cosas. Pues pues voy a tener, mi primer trabajo va a ser ese, eh tener que tener las imágenes por separado y el texto por

**Juan Manuel Rios:** Y el texto por separado, ¿no?

**Fabio Argañaraz:** separado.

**Juan Manuel Rios:** O sea, por ejemplo, te hagamos una una cosa acá, ¿no? Un ejemplo. Yo a esta carta, espera, le borro todo esto.

**Fabio Argañaraz:** Claro,

**Juan Manuel Rios:** Eh,

**Fabio Argañaraz:** porque todo el marco

**Juan Manuel Rios:** tendría que estar en blanco, ¿no? Sin el sin el texto y sin los atributos. Y eso vos le ponés aparte del texto,

**Fabio Argañaraz:** Claro. Ah.

**Juan Manuel Rios:** tendría que estar solo el digamos el marco de la carta, estos espacios vacíos. acá la imagen, digamos, y nada más.

**Fabio Argañaraz:** Sí. Eh, no, sin la Claro, sin la imagen, porque tendría que tener una sin imagen, eh, sin el título, sin la descripción y sin los y sin los power up al costadito, porque eso va cambiando.

### **00:42:25**

**Juan Manuel Rios:** Sí.

**Fabio Argañaraz:** como tener por un lado el layout general y después a eso, claro, dependiendo de qué carta sea, ir agregándole las diferentes imágenes. Tendría que tener un banco de imágenes porque es la misma imagen para todos. Y ahí ya tengo la Y después va cambiando dependiendo del idioma, el título y la descripción, porque después lo otro sigue siendo siempre lo mismo, eh, siempre va a ser héroe,

**Juan Manuel Rios:** Oh.

**Fabio Argañaraz:** siempre va eh ah,

**Juan Manuel Rios:** Esta

**Fabio Argañaraz:** eh, eso este león solamente viene en nivel se o viene en nivel 1 2 3 4 5 Seis.

**Juan Manuel Rios:** imagen viene solo en nivel seis. Mira, te te muestro si quieres el de los gladiadores, eh, los héroes.

**Fabio Argañaraz:** Es como que en primer en primer nivel es el chavito de allá.

**Juan Manuel Rios:** Estos son los estos son los cuatro de nivel uno. Eh, este chavoncito del agua, la serpiente, el leoncito y el chavón esclavo. Esos son los de nivel uno.

**Fabio Argañaraz:** Bien. Y después le puedo poner cualquier nivel dos encima o al o alo encantado solamente el

### **00:43:33**

**Juan Manuel Rios:** Sí.

**Fabio Argañaraz:** reclute.

**Juan Manuel Rios:** No, no, no tenés restricción. Por ejemplo, si vos mezclas si vos te creas un mazo de amazonas y gladiadores, puedes poner primero el leoncito y encima la minita, si es nivel dos. Nada te impide hacer eso, digamos.

**Fabio Argañaraz:** a cualquier nivel de

**Juan Manuel Rios:** Cualquier nivel dos. Sí, sí, sí.

**Fabio Argañaraz:** claro lo que sí tengo que tener siempre va o me conviene tener siempre uno de cada

**Juan Manuel Rios:** Porque

**Fabio Argañaraz:** nivel porque la Ah,

**Juan Manuel Rios:** sí

**Fabio Argañaraz:** eso también la única condición de ganar el juego es llegar a nivel 8o o hay o puedo ganar de otra manera.

**Juan Manuel Rios:** hay otra condición que similar a Yu-Gi-Oh cuando es tu turno y no podés robar cartas, o sea, ya usaste todo el mazo y no te salió, digamos, ahí perdiste.

**Fabio Argañaraz:** Ah, bueno. O sea, sí o sí tengo que tener un nivel ocho.

**Juan Manuel Rios:** Sí, sí, sí. Por ejemplo,

**Fabio Argañaraz:** Si no tengo

**Juan Manuel Rios:** mira.

### **00:44:26**

**Juan Manuel Rios:** Sí, sí, sí. Eh, por eso es también muy importante si si usaste el nivel 8o porque lo descartaste, qué sé yo, lo tenés que poder eh reciclar,

**Fabio Argañaraz:** recuperar.

**Juan Manuel Rios:** ¿no? Porque si no ya fue, ya no ya no tenés condición de victoria. Para reciclar los los monstruos que están en el arca, o sea, en el cementerio, sirven todos los que se llaman araldo, ¿ven? Araldo del destino, araldo del ego. Todos los araldos y todos los mazos tienen por lo menos dos. Todos los araldos eh reciclan héroes del del arca, o sea, porque si no perdés el nivel 8o y ya perdés la condición de victoria. O sea,

**Fabio Argañaraz:** Eh,

**Juan Manuel Rios:** que yo te tendría que dar todos estos eh pelados, digamos, solo con la imagen y después también con la miniatura o por ahora solo eh pelados

**Fabio Argañaraz:** eh, claro, estaría bueno que sea la imagen pelada, cosa de

**Juan Manuel Rios:** la imagen pelada y después vos le rellenás con con el texto que va a venir aparte, digamos.

### **00:45:43** {#00:45:43}

**Fabio Argañaraz:** Claro, el texto ya serían iconitas aparte.

**Juan Manuel Rios:** Bien,

**Fabio Argañaraz:** armar y claro, incluso en el leo ahy abajo la izquierda no veo que dice

**Juan Manuel Rios:** acá sí.

**Fabio Argañaraz:** porque no ahí dice tu nombre

**Juan Manuel Rios:** Sí. Y acá es el el código de la carta, digamos,

**Fabio Argañaraz:** alcohol.

**Juan Manuel Rios:** que es un código de identificación único para cada carta.

**Fabio Argañaraz:** Ah, entonces esto también hay que sacar.

**Juan Manuel Rios:** Sí, yo en un texto ahora no lo tengo a mano, pero en un documento de Google tenía, por ejemplo, carta, título, esclavo encadenado, decía héroe en otro renglón, nivel uno, eh, fuerza ocho, tipo guerrero, civilización romana, efecto, descripción, esto. Después decía código de la carta y bueno, acá no porque es solo mi nombre, o sea, todo eso ya lo tengo en texto en italiano. Lo voy a traducir, digamos, y te mando todas las cartas peladas y el el texto aparte.

**Fabio Argañaraz:** Ah, bien, bien, perfecto. Claro. Eh, sí, eso me haría falta. Bueno, después ahí en las reglas supuestamente está todo, pero bueno, cualquier cosita ya ahora después entendido más o menos, pero después leyendo las reglas, si es que falta algo,

### **00:47:02** {#00:47:02}

**Juan Manuel Rios:** Sí, sí, sí, sí,

**Fabio Argañaraz:** eh, ahí cualquier cosa te pregunto, lo agregamos.

**Juan Manuel Rios:** sí, sí, sí, sí.

**Fabio Argañaraz:** Voy a hacer eso, ¿eh? Y estaría bueno que sí arranquemos con con dos mazos hacer como una pruebita y después agregamos. Eh, claro, debería debería empezar con el mazo de eh del pivito y del padre, del romano y del mañ

**Juan Manuel Rios:** Sí, sí, sí. Está bien porque porque el el como en la historia el niño empieza a jugar desde cero, digamos, es el único que no conoce el juego, el mazo del del niño eh casi todos los héroes eh no tienen efecto y es para quien empieza está bien porque si no, por ejemplo, el del gladiador te tenés que memorizar el efecto de cada uno, ¿viste? Está j\*\*\*\*\*, pero si te gusta el juego lo haces. Lo mismo de las de las Amazonas son refuertes, pero tenés que saber usarlas. En cambio, el mago tenés que saber el nivel y la fuerza y nada más.

**Fabio Argañaraz:** Hm.

### **00:48:11** {#00:48:11}

**Juan Manuel Rios:** Es más fácil, digamos.

**Fabio Argañaraz:** Ah, bien. Eh, y bueno, igual yo puedo comenzar más o menos si me pasas el manual, pero eh acá eh ¿qué te iba a decir? Pudiste crearte la cuenta ayer.

**Juan Manuel Rios:** Eh, la GitHub eh me lo creé, pero después me descargué las cosas que me dijiste, pero No, no, no, no, no las usé, digamos, pero con decime, decime.

**Fabio Argañaraz:** Sí, solamente quería que más o menos te crees la cuenta e para decirte cómo compartimos recursos para ahí, porque eh también está la la opción de de un Google Drive, pero para que te sea más fácil después ir viendo ahí cómo va quedando todo, eh, creé un, ¿cómo se llama? un repositorio. A ver, ahí te compartan.

**Juan Manuel Rios:** A ver, eh, si quieres compartirme la pantalla. A ver.

**Fabio Argañaraz:** Eh, bueno, la idea acá es yo creo un repositorio y acá te agrego a vos. Invocation TSG.

**Juan Manuel Rios:** Sí.

**Fabio Argañaraz:** Espérate un segundito que

**Juan Manuel Rios:** Ah, sí. Yo me creé ya con la cuenta de de Gmail e de se llama invocation verse como universe invocationverse@gmail.com

### **00:50:06** {#00:50:06}

**Fabio Argañaraz:** a veration. Así.

**Juan Manuel Rios:** Verse, eh, no, sí, así verse. Sí. @gmail.com.

**Fabio Argañaraz:** Este 88\.

**Juan Manuel Rios:** Eh, sí. E, ah, ese es mi nombre de usuario que me cree. Sí, sí.

**Fabio Argañaraz:** A ver.

**Juan Manuel Rios:** ¿Crees que me fije el mail si me llegó la invitación?

**Fabio Argañaraz:** Eh, sí, en en el mail o también si entrás a gitub.com, acá arriba hay un buzón.

**Juan Manuel Rios:** Ah, bueno. Ah, directamente ahí. Bueno, me fijo después así veo ahora la tu pantalla.

**Fabio Argañaraz:** Ah, bien. E, bueno, yo más o menos para darte una idea, lo que suelo hacer crear eh una parte de documentos eh para la Entonces,

**Juan Manuel Rios:** Claro, para que entienda el juego,

**Fabio Argañaraz:** generalmente Claro.

**Juan Manuel Rios:** las reglas, el mecanismo, eso.

**Fabio Argañaraz:** Entonces, le genero todas las reglas, ¿sí? Eh, le genero, bueno, toda la parte de arte, como vos ya tenés un montón de cosas, bueno, todo esto lo leería de tu de tu proyecto, de todo lo que me vayas pasando, compartiendo.

### **00:51:30**

**Juan Manuel Rios:** Ah,

**Fabio Argañaraz:** Entonces,

**Juan Manuel Rios:** una pregunta. Las imágenes esas que te voy a pasar, ¿en qué formato deberían ser? PDF, PNG.

**Fabio Argañaraz:** eh, en un formato de imagen, si PDF va a ser medio medio complicado.

**Juan Manuel Rios:** Ah, PNG.

**Fabio Argañaraz:** Sí, sí,

**Juan Manuel Rios:** Bien, bien,

**Fabio Argañaraz:** si puedes PNG,

**Juan Manuel Rios:** bien.

**Fabio Argañaraz:** en realidad cualquiera que el que se sea más cómodo pues total después hago la traducción cualquier cosa, así que en el que en el que te sea más fácil eh,

**Juan Manuel Rios:** PNG, entonces.

**Fabio Argañaraz:** sea pero que no sea PDF no más.

**Juan Manuel Rios:** Bueno, bueno, está bien. Bien.

**Fabio Argañaraz:** También si tenés este

**Juan Manuel Rios:** Claro. Y el texto ese que tiene todas las propiedades del de las cartas, ¿ese en PDF o en un formato?

**Fabio Argañaraz:** eh bueno, sí, si tenés en PDF, pásámelo en PDF, ¿no? No hay problema. Sí, si es texto nada más,

**Juan Manuel Rios:** Si no,

**Fabio Argañaraz:** ¿eh?

**Juan Manuel Rios:** porque yo lo tendría que que cargar ahí, ¿no?

### **00:52:25** {#00:52:25}

**Juan Manuel Rios:** en esa página, en el proyecto. No.

**Fabio Argañaraz:** Eh, sí, acá en este proyecto. Entonces, la idea es que, bueno, eh, ahora si me compartís en un ratito, eh, la idea es que eh acá vamos a ir armando todo el todo el espacio, cada uno de los de las carpetitas y ahí vamos poniendo eh todos los recursos que tengas. Y bueno, la idea es ir poniendo eh acá todos los, ¿cómo te llamas? todas las imágenes que tengas, cosa de ir armando todos los estilos que tengamos, eh, porque la idea es que siga siempre esta partecita de arte, de decir, bueno, siempre que tenga tales colores que, bueno, vos tenés un tipo de color marcado para tu para

**Juan Manuel Rios:** para cada tipo de carta.

**Fabio Argañaraz:** tu para cada tipo de carta y eso,

**Juan Manuel Rios:** Sí, sí.

**Fabio Argañaraz:** así que eso sería lo importante hacer.

**Juan Manuel Rios:** O sea,

**Fabio Argañaraz:** Eh,

**Juan Manuel Rios:** que la No, decime, decime. Escucho.

**Fabio Argañaraz:** y otra cosa que eh bueno, una vez que que ya ve ahí el reglamento todo, que me digas más o menos eh cuáles son todas las cadenas de acciones por turno.

### **00:53:45** {#00:53:45}

**Fabio Argañaraz:** Por ejemplo, ahí me decías de que cuando alguien pone una alineación o un poder, no lo puedo usar automáticamente, sino que ahí vamos a tener tiempo de

**Juan Manuel Rios:** tiene que esperar a ver si el otro responde.

**Fabio Argañaraz:** espera a ver Yeah. si el otro quiere anular o no,

**Juan Manuel Rios:** Sí, sí, sí, sí.

**Fabio Argañaraz:** pero eso tiene que estar sí o sí, independientemente si la otra persona tiene o no carta, porque puede querer mentir. En cambio, si no tiene y lo hacemos pasar automáticamente,

**Juan Manuel Rios:** Sí,

**Fabio Argañaraz:** no le da la oportunidad de mentir.

**Juan Manuel Rios:** mira, mira, yo que juego mucho. Bueno, ahora soy jugador profesional de Yu-Gi-Oh, no sé si te había comentado, ¿eh? Bueno, no es que soy profesional profesional, pero juego torneos contra los profesionales y les gano. O sea, que viste, soy un jugador de elo bajísimo, pero el que le toca conmigo y pierde es como que cagó y por y juego online también. Y eso que vos decís, eh, es reimportante porque, por ejemplo, esa es la gran diferencia entre jugar Yu-Gi-Oh con las cartas y jugar online,

### **00:54:56**

**Fabio Argañaraz:** ¿Tenés

**Juan Manuel Rios:** que yo soy mucho más fuerte jugando con las cartas porque el otro no sabe lo que tengo y siempre lo puedo beitear, ¿viste? Como que me juega un bicho y yo le digo, "Esperá para ver si activo algo y yo no tengo nada." y el otro ya se hace la cabeza y después pierde. Eso jugando online en Yu-Gi-Oh en el en el en la plataforma que yo juego no se puede porque como es automático, el juego solo le te pausa cuando cuando ve que vos podés responder

**Fabio Argañaraz:** posibilidad?

**Juan Manuel Rios:** y cuando no podés no te pausa. Entonces el otro siempre va a saber si lo estás baiteando o no y te caga la mitad de la

**Fabio Argañaraz:** que no tenés nada.

**Juan Manuel Rios:** estrategia.

**Fabio Argañaraz:** Claro,

**Juan Manuel Rios:** Eso que vos decís es muy importante y me dice que ya entendés mucho del juego.

**Fabio Argañaraz:** es como claro, es como en el en el truco no te dejan. Hay muchos juegos que cuando es envido no te dejan mentir el envido.

### **00:55:50**

**Fabio Argañaraz:** Es como cantar los puntos y cantar los que tenés. En cambio, hay gente que miente los puntos y después si vos no le dijiste, "Che, a ver, mostrame las cartas". Pasaste de largo y ganaste mintiendo el mío.

**Juan Manuel Rios:** Pero esa es la base del del truco, ¿no? Es mentira. O sea, si te quitan eso, ya te quitan la mitad del juego, básicamente. Bueno, pero habrá alguien que le gusta jugar sin mentir, digamos.

**Fabio Argañaraz:** como la gente que le gusta jugar sin flor.

**Juan Manuel Rios:** Sí, es importante eso que que siempre te tiene que dar, no sé, 5 segundos para que el otro diga algo o o que pueda hacer algo. Sí, sí, está buenísimo eso.

**Fabio Argañaraz:** Ganamos 5 segundos. Creo que es muy muy poco porque también depende ahí del delay que tenga la otra persona.

**Juan Manuel Rios:** Ah, eso es otra cosa, porque vos lo estás pensando para hacerlo un juego online o solo o un single player, digamos, contra la máquina.

**Fabio Argañaraz:** Mi idea principal era que primero podamos hacer un single player para probar a ver cómo van todas las mecánicas.

### **00:57:00** {#00:57:00}

**Fabio Argañaraz:** Eh, en estas primeras dos semanas hacer algo así, probar a ver si funcionan bien todas las mecánicas, eh, y después recién si va todo bien ahí lo expandimos más. No sé, ahí si querés podemos o agregar un modo historia o directamente pasar a un, ¿cómo se llama?, a un modelo de PvP.

**Juan Manuel Rios:** Ah, player versus player.

**Fabio Argañaraz:** Claro,

**Juan Manuel Rios:** Sí,

**Fabio Argañaraz:** pero

**Juan Manuel Rios:** no me parece bien porque porque como yo te decía, el juego está en fase de prueba y las reglas, digamos, lo ideal es que sean ya las definitivas, pero jugando se ven los BS, ¿no? Los errores, las cosas que no cubren las reglas, cómo se resuelven y eso hay que hay que hacerlo más pulido, digamos.

**Fabio Argañaraz:** eh por eso primero hacer un modelo offline y

**Juan Manuel Rios:** Sí, sí, sí, sí,

**Fabio Argañaraz:** después recién pasar un modelo más y bueno y después

**Juan Manuel Rios:** sí.

**Fabio Argañaraz:** también hay que pensar el tema de la de la economía que tenga, dónde va si van a ir publicidad, dónde van a ir, si entre turno y turno.

### **00:58:16** {#00:58:16}

**Fabio Argañaraz:** Claro, capaz que si es modo historia podés meterle más publicidades, que vea una publicidad en el medio, pero si es PvP ya no le podes meter publicidad en el medio porque te corta todas las

**Juan Manuel Rios:** te corta la jugada, che. Y hablando de eso de

**Fabio Argañaraz:** esperando que el otro jugador termine de dar la publicidad.

**Juan Manuel Rios:** mientras el otro decide si responde, mira esto de garbarino. No, no, no me no me parece muy descabellado, ¿no? Pero ya

**Fabio Argañaraz:** Termin tu turno y después cuando termin la publicidad ya jugó el otro.

**Juan Manuel Rios:** bueno, perdiste la chance de responder porque viste la publicidad. auspicia Sancor seguro. Yo también estaba pensando, por ejemplo, los juegos de Yu-Gi-Oh surgieron así en el 1998, creo que salió el primero, era single player contra el Y se hicieron así, digamos, un juego para el mazo de Yugi, un juego para el mazo de Joy y un juego para el mazo de Kaiba. tres personajes, solo podía jugar contra Yugi o solo contra Joy o solo contra Kaiba.

### **00:59:30** {#00:59:30}

**Juan Manuel Rios:** Y eso yo creo que les permitió,

**Fabio Argañaraz:** Hai

**Juan Manuel Rios:** como decís vos, eh ver que las reglas funcionaban no solo en el mundo real, sino también en el mundo virtual, pulir bags, eh, y preparar ya las las interacciones para después del tercer juego, recién salió un modo land, viste que te podías conectar con otro y jugar, pero al principio no. O sea,

**Fabio Argañaraz:** mamá.

**Juan Manuel Rios:** me parece que ese es el camino.

**Fabio Argañaraz:** Claro, por eso te decía Eh, podríamos arrancar así de que sea primero un modo solo contra la guía y bueno y ahí probar todo. Y después ya podemos o agregar modo historia donde no sé que siga la historia del libro y y después capaz agregar el PP o si no si querés sin mod historia, pero estaría bueno que tenga mod historia cosa de de ir primero arrancar

**Juan Manuel Rios:** Sí. Sí, así.

**Fabio Argañaraz:** con un a los bifes de una para probar que que estén todas las reglas Bien. Y después recién hacer el el modo historia, era mi mi idea,

### **01:00:40** {#01:00:40}

**Juan Manuel Rios:** Sí.

**Fabio Argañaraz:** mi roadmap.

**Juan Manuel Rios:** Y y ¿cuánto cuesta hacer todo esto?

**Fabio Argañaraz:** Eh, eh, yo tengo el modo, ¿cómo se llama? El J9 Pro y, bueno, para juegos pequeños vengo bien y por eso te decía, veamos hasta el hasta la primera iteración. Veamos cómo voy de créditos y eso, pero eh claro, porque con los otros juegos yo venía bien, pero bueno, eran juegos más más simples,

**Juan Manuel Rios:** Claro.

**Fabio Argañaraz:** pero ahora sí es un poquito más complejo.

**Juan Manuel Rios:** Bra.

**Fabio Argañaraz:** Eh, yo creo que con dos semanas ahí seguramente ya armo algo bien y ahí probamos y después de ahí veo e, ¿qué te iba a decir? Eh, nada, yo con el tema de desarrollo voy bien, como te digo. Eh, total, yo sé que vos le vas a meter todo el tema de diseño y bueno, después si hay que hacer balance y eso, yo sé que vos eh vas a estar más en ese tema. Así que y bueno y en tema de eh algo que generalmente el juego tiene mucho testing y bueno, el que el que más va a estar ahí vas a ser vos todo.

### **01:02:13**

**Fabio Argañaraz:** Así que yo creo que en ese en ese sentido podríamos hacer un un 50 porque creo que vas a estar mucha mucho en el desarrollo y no generalmente eso es lo más costoso. la parte del mantenimiento, porque muchas veces la parte inicial es como como que sí cuesta un poco, eh, pero después vamos a tener que hacerle mucho mucho mantenimiento porque vamos a encontrar ahí varios books, así que ahí voy a necesitar de tu ayuda más que nada o de o de otra gente ahí que lo que lo pruebe. Pues sí, yo lo voy a probar, pero vos sos el que más expertiz tiene con con todo el tema de prega.

**Juan Manuel Rios:** Sí, sí, sí. O sea, por ejemplo, yo, ¿cuánto cuánto dinero necesito yo para empezar este proyecto?

**Fabio Argañaraz:** Eh, yo creo que en esta primera etapa no voy a necesitar eh, a ver, con el plan que tengo yo, eh, por estas dos semanas voy a andar bien, pero a ver, después el siguiente plan de IAT como para si queremos avanzar más rápido inuplica lo que tengo.

### **01:03:35** {#01:03:35}

**Fabio Argañaraz:** tengo ahora de cuota, así que de últimas para pasar al otro plan, eh, que sale cento 120 creo que es,

**Juan Manuel Rios:** Sì. 0\.

**Fabio Argañaraz:** eh, no pesos 120,000 pesos,

**Juan Manuel Rios:** Ah.

**Fabio Argañaraz:** creo que es.

**Juan Manuel Rios:** Ah.

**Fabio Argañaraz:** Si está por acá, ¿no? Eh, está Google. Ah, puedes ir por acá o por acá. Claro, pues yo tengo el pro y ya el siguiente, ah, no es 150, que esto si lo queremos adelantar un poquito más, eh, son 3 porque ahora subió el

**Juan Manuel Rios:** al mes, ¿no?

**Fabio Argañaraz:** Claro, esto si queremos acelerarlo al máximo con la última que tiene cinco veces más de lo que tengo de de ella. Si queremos meterle más patas, ya tendría que que meter

**Juan Manuel Rios:** Y si no se puede seguir, pero a un ritmo menor, digamos, o no se puede seguir con el plan actual que tenés.

**Fabio Argañaraz:** Claro. Sí. Eh, sí, sería un ritmo menor porque después yo tengo con el plan que tengo y en el último modelo es como que está un poco limitado.

### **01:05:15** {#01:05:15}

**Fabio Argañaraz:** Entonces, en las primeras etapas donde más lo voy a quemar y después voy a ir con un con un plan más más tranqui, pero igual voy a ir avanzando. En cambio, con este es como que te da cinco veces más de lo que tengo ahora, así que es una burrada. Si querés que lo aceleremos a full. Pero bueno, como te digo, eh, si querés te aviso, te voy mostrando lo que vamos haciendo y si querés que le metamos más sería.

**Juan Manuel Rios:** Sí, sí. Por ahora yo no digamos no estoy apurado con el tiempo, o sea, que para mí esa no es no es que yo te digo para Navidad tiene que ya salir, no digamos eso lo podemos ir manejando tranquilamente. O sea,

**Fabio Argañaraz:** Por eso,

**Juan Manuel Rios:** que por ahora

**Fabio Argañaraz:** igual, como te digo, así que Vamos, vamos viendo. Te presento más o menos cómo vamos avanzando y si te va gustando y me decí metamos más.

**Juan Manuel Rios:** Claro,

**Fabio Argañaraz:** Le metemos.

**Juan Manuel Rios:** porque después eh a mí me pasó también con el libro, ¿no?

### **01:06:11** {#01:06:11}

**Juan Manuel Rios:** Yo escribí el libro, hice la la tapadura, todo el diseño, las imágenes, ya está, lo publiqué y bueno, no se vende solos, ¿viste? Tenés que hacer campañas o marketing o tener red social que yo no tengo al momento de invocation. Y con el juego, ¿cómo es? Imagínate que ya funciona para jugar contra la máquina. ¿Cómo haces que le llegue a la gente, que lo descarguen, que lo paguen? ¿Cómo obtenemos ganancia de eso?

**Fabio Argañaraz:** Claro, por Eso para un juego también eh algo que lo definen mucho son como las primeras semanas, entonces como que ya tenemos que tener bien definidas eh campaña de marketing, tenés que tener eh ahí sí vamos a tener que ir con con Google Ads o publicitarlo en Facebook, ver eh de que Facebook, Google lo se lo den como, ¿cómo se llama? como ads, como sponsors, como publicidades, a los que tengan ese público eh objetivo o también,

**Juan Manuel Rios:** O sea,

**Fabio Argañaraz:** no sé,

**Juan Manuel Rios:** que ahí sí eh vamos a necesitar un budget

### **01:07:26** {#01:07:26}

**Fabio Argañaraz:** de YouTube.

**Juan Manuel Rios:** para publicitarlo,

**Fabio Argañaraz:** Claro,

**Juan Manuel Rios:** ¿no?

**Fabio Argañaraz:** claro,

**Juan Manuel Rios:** Y vos me estabas proponiendo 50 y 50 tanto en las inversiones como en las ganancias, digamos.

**Fabio Argañaraz:** eh. Claro. Sí, la idea es que vayamos 50 50\.

**Juan Manuel Rios:** Por ejemplo, si hay que si hay que poner \$100 para publicidad, yo pongo 50, vos pones 50 y y bueno, de todo lo que se gane también hacemos mitad y mitad.

**Fabio Argañaraz:** Claro, esa sería mi idea, que vayamos 50 50 si le metemos bastante.

**Juan Manuel Rios:** Me parece justo. Me parece justo porque

**Fabio Argañaraz:** se te Claro, ya sé que de tu lado también tenés ahí tu público físico, así que seguramente ahí puedes hacer un poquito más más grande todo, pero después sí online hay que meterle alguna campaña publicitaria.

**Juan Manuel Rios:** sí, sí, sí. Totalmente de acuerdo. Bueno, está está bien, está bien. Eh, sí, me gusta. Entendiste muy bien. Sos una persona muy que me gusta hablar porque sea otra persona.

### **01:08:39**

**Juan Manuel Rios:** Como que entendiste muy bien la idea de lo que es Invocation, la mecánica del juego básica.

**Fabio Argañaraz:** H

**Juan Manuel Rios:** ¿Sabes ya más o menos cómo cómo sería de programarla a la inteligencia artificial? Y no sé, hiciste preguntas muy cuerdas de eso. Meo, viste, yo soy yo soy una persona soy como un payaso, me gusta la joda y todo eso y bromear, pero con las cosas que yo creo soy muy muy serio y muy estructurado y y

**Fabio Argañaraz:** Claro,

**Juan Manuel Rios:** bueno,

**Fabio Argañaraz:** si tienes tu background de ingeniero es como que nunca se te va la

**Juan Manuel Rios:** este sí

**Fabio Argañaraz:** estructuración de de fondo.

**Juan Manuel Rios:** sí y bueno,

**Fabio Argañaraz:** Sí.

**Juan Manuel Rios:** está está todo todo en orden con vos de qué bien. Yo no yo no sabía que, bueno, viste, ya pasaron 10 años desde que nos recibimos. Vos habrás hecho un montón de cosas. ¿En qué momento te empezaste a dedicar como a a hacer juegos?

**Fabio Argañaraz:** Eh, no hace poquito relativamente porque a ver, vengo en realidad de en la pandemia, me hice un background más eh al desarrollo web.

### **01:09:51** {#01:09:51}

**Fabio Argañaraz:** Entonces, eh de ahí en adelante es como que ya empecé a trabajar con con desarrollo, desarrollo. Y ahora con el tema de la IA es como que todas las tecnologías eh se pueden adaptar a videojuegos y no sé si viste que ahora salieron un montón de de adaptaciones de videojuegos, por ejemplo, está el Counter Strike para jugarlo online. Entonces, eh el lo que tiene la IA es que está entrenada con el código ya existente. Entonces el código ya existente está muy apoyado en lo que es desarrollo web. Hay muchísimo desarrollo web, entonces como que está muy acelerado por ese lado. Así que estoy aprovechando el boom, pero yo ya venía, como te digo, laburando con esto desarrollo web y son las mismas tecnologías. Entonces, el juego es web, pero la portabilidad lo hago a celular. Pues generalmente eh en celular es como que le podés meter ahí, viste, toda la las publicidades. En cambio, como que si le metés en en online es como como que te la puedes saltear un poquito más fácil. En cambio, en celular es un poquito más más difícil.

### **01:11:07** {#01:11:07}

**Fabio Argañaraz:** Si hay unas maneras de saltárselo que es eh, ¿cómo se llama? Les podés poner un DNS a tu celular que bloquee todos los todas las IP que tengan que ver con publicidades, pero generalmente si haces eso te hacen funcionar mal algunas aplicaciones. Sí. Entonces muchas veces bueno casi nadie tiene ese el bloqueador de publicidad. Así que creo que por ese lado es un buen una buena manera de ganar dinero por ese lado.

**Juan Manuel Rios:** con las publicidades,

**Fabio Argañaraz:** Así que claro,

**Juan Manuel Rios:** digamos.

**Fabio Argañaraz:** con publicidad y bueno, pero por eso tenés que buscar un buen modelo de decir, bueno, a ver, eh, te voy a dejar jugar el modo campaña. Bueno, pasaste esto, te meto una publicidad. Pasaste,

**Juan Manuel Rios:** Claro, claro.

**Fabio Argañaraz:** querés recargar vida, publicidad, querés tal cosa, publicidad. Entonces, meterle a de que no sea tan invasivo, de que tenga que ver a cada rato, pero mientras más quieras jugar o a veces, no sé, te dan una recompensa, una moneda, pero si querés dos monedas, bueno, ya tener una publicidad y te doy dos.

### **01:12:11**

**Fabio Argañaraz:** No sé si si jugar muy muy

**Juan Manuel Rios:** Sí, sí, sí, sí. Está bien. E por ejemplo,

**Fabio Argañaraz:** común.

**Juan Manuel Rios:** el juego de Invocation, ¿vos lo estás pensando? O sea, ¿va a ser eh una página web o va a ser una app para Android? Eso no te había preguntado.

**Fabio Argañaraz:** Eh, va a ser una app para Android, pero eh yo lo que hago es página web que después yo uso una herramienta que lo convierte en en una parante.

**Juan Manuel Rios:** O sea,

**Fabio Argañaraz:** Eh,

**Juan Manuel Rios:** van a hacer como la parte de prueba de la mecánica, eso como una página web y una vez que esté ya funcionando, la pasás a Android como app.

**Fabio Argañaraz:** claro, claro. Es más fácil probar todo web y después pasarlo. Si no, a cada rato tendría que estar compilando todo para que funcione en Android. probado en Android y es más difícil que a ver con tecnologías que son en dos dimensiones, así como esto que querés hacer funciona muy bien.

### **01:13:14**

**Fabio Argañaraz:** Ya cuando son con tres dimensiones, muchas veces es mejor hacer alguna aplicación que sea nativa de Android, que sea solamente funciona en Android, pero acá con las versiones web funciona muy bien porque como te digo, la IA trabaja muy bien todo lo que es tecnologías web, así que sale más tiene mucho más código de fondo que es web que código de aplicaciones, porque generalmente las aplicaciones de de juego y esas cosas que son con un motor en 3D por detrás suelen ser más privadas, entonces como que no está público el código, entonces a veces un poquito más más difícil trabajarlo de ahí. Bueno, y también hay que cada vez que hay que probar el juego, hay que tener todo un proceso de compilado en el medio, de hacer eh de ejecutar tu motor de pruebas de Android recién ahí probarlo. Pero acá web lo vamos a probar hasta aquí.

**Juan Manuel Rios:** Bien, bien, bien. hablando de eso 2D y 3D, porque por ejemplo las imágenes que yo te mostré de las cartas ya son obviamente a mí me gustaría en un futuro que sea que no sean hechas con IA, viste, que sea un diseñador profesional que las haga, pero eso va a ser en el futuro, digamos, pero las cartas que yo te mostré ya están, digamos, es es el arte definitivo por ahora.

### **01:14:37** {#01:14:37}

**Juan Manuel Rios:** En cambio, lo que te mostré de la arena y del layout, eso es reprovisorio. Eso tiré dos líneas con Canva y cuadraditos y lo hice.

**Fabio Argañaraz:** H

**Juan Manuel Rios:** Pero, o sea, eso no va a ser así como se va a ver, ya lo vamos a definir bien, pero de las dos que te mostré, una que era tipo en 2D plano y la otra que se veía como una proyección Sì. ¿Cuál cuál te parecía mejor para el juego?

**Fabio Argañaraz:** Eh, no, papá, a mí me gusta más que sea así como proyección como desde arriba, así tipo eh tridimensional que lo ves así de arriba, porque vas eh yo he jugado también al Ayar. Uno que es muy muy conocido de cartas también. El Magic también se ve

**Juan Manuel Rios:** Ah, lo jugaste online en computadora.

**Fabio Argañaraz:** en computadora, ¿no? Yo jugué el modo historia que viene, viene un juego que es repesado, pero me acuerdo fue no el que es

**Juan Manuel Rios:** Pero, ¿en qué consola? O web.

**Fabio Argañaraz:** para si lo jugaste.

### **01:15:42**

**Juan Manuel Rios:** Ah. Ah, no, yo nunca jugué Magic ni con las cartas físicas ni online, pero si tenés un video, pasá así veo cuál cuál es la el entorno gráfico que vos estás imaginando como ideal.

**Fabio Argañaraz:** Eh, sí, ¿ves? Algo algo así.

**Juan Manuel Rios:** Así se ve en el juego. Está resarpado. Se ve muy realista. No,

**Fabio Argañaraz:** O sea,

**Juan Manuel Rios:** zarpadísimo.

**Fabio Argañaraz:** es que se ve así medio inclinado, así te decía yo.

**Juan Manuel Rios:** De una,

**Fabio Argañaraz:** Pero es este está buenísim Claro que no pensé que lo había jugado,

**Juan Manuel Rios:** de una.

**Fabio Argañaraz:** pero eso está ese españo.

**Juan Manuel Rios:** Bueno, eh yo cuando te pase las imágenes de las cartas, eso que habíamos dicho y el texto, eh, bueno, antes de pasarlo te voy a mandar un WhatsApp para que nos podemos conectar y me ayudas a cargarlo bien en el lugar que corresponde, ¿no? Yo te contacto cuando los tenga listos y a ver,

**Fabio Argañaraz:** ¿Ves?

**Juan Manuel Rios:** a ver.

### **01:16:57**

**Fabio Argañaraz:** Mira, este es así.

**Juan Manuel Rios:** Está bueno que eso también como que las cartas se elevan y entran en primer plano, ¿no? Así las podés ver bien. Sí, lo que yo veo que estoy necesitando ahora es el layout definitivo de la arena, porque este que se ve en el vídeo está bien, te invita a jugar. En cambio, el otro no tengo que hacer una cosa más eh más copada,

**Fabio Argañaraz:** Espérate.

**Juan Manuel Rios:** pero eso también. A ver, yo yo te puedo mandar ahora las imágenes de la arena que tengo y si vos si vos querés y tenés tiempo, podés también probar a hacerla en un modo más copado, más gráficamente más llamativo, digamos, más invitante.

**Fabio Argañaraz:** Claro, igual no hay problema. Yeah. Porque la idea es tener una una imagen como para probar, pero yo puedo más que nada necesito las reglas porque yo de fondo puedo ponerle la imagen

**Juan Manuel Rios:** Mm.

**Fabio Argañaraz:** y poner león ahí nada más, pero la idea es probar las mecánicas. Una vez que funcionen las mecánicas,

### **01:18:15** {#01:18:15}

**Juan Manuel Rios:** Bien, bien. Esa es la prioridad. Entonces, que funcionan las mecánicas.

**Fabio Argañaraz:** claro, lo más Claro,

**Juan Manuel Rios:** Después el layout es más fácil de cambiar, ¿no?

**Fabio Argañaraz:** después es más fácil cambiar el Pero ves rebueno como tiene

**Juan Manuel Rios:** Bien, bien, bien. Ese sí, sí,

**Fabio Argañaraz:** ves algo

**Juan Manuel Rios:** sí está muy bueno. Yo el que yo juego de de Yu-Gi-Oh online

**Fabio Argañaraz:** así como que este es

**Juan Manuel Rios:** es no es como este, es mucho más pete, digamos, al nivel gráfico.

**Fabio Argañaraz:** Claro, pero este es como que está bueno.

**Juan Manuel Rios:** Este está bueno.

**Fabio Argañaraz:** Es que por ejemplo ahí esconde lo que es la descripción, ¿entendés? Solamente ver el maguito y ver la información que necesitaban nada más.

**Juan Manuel Rios:** Y vos cuando lo cliqueas ves eh lees lo que tenés que

**Fabio Argañaraz:** Claro,

**Juan Manuel Rios:** leer.

**Fabio Argañaraz:** claro. Podes ver toda la carta completa una vez que la cliqueas.

**Juan Manuel Rios:** Ah, está bueno eso. No lo había pensado como cuadrado,

### **01:19:13**

**Fabio Argañaraz:** Acá

**Juan Manuel Rios:** pero si te ahorra mucho espacio. Copado.

**Fabio Argañaraz:** y ahí cuando le hac ahí.

**Juan Manuel Rios:** Copado. Ah, pero ahí dice solo criatura. Bueno, en el texto veo que ahí tiene un espacio en blanco cuando lo abre, cuando se ve toda la carta. Ahí, por ejemplo, dice solo criatura. Ah, porque es así la carta.

**Fabio Argañaraz:** Claro, capaz que esta carta no tiene ninguna descripción en sí.

**Juan Manuel Rios:** Ah,

**Fabio Argañaraz:** Bueno,

**Juan Manuel Rios:** puede ser que está mostrando las cartas más básicas también. Sí,

**Fabio Argañaraz:** claro.

**Juan Manuel Rios:** puede ser.

**Fabio Argañaraz:** Poremplo esta sí tiene, pero no sé si el mago tiene. A ver, porque creo que acá lo muestra el mago. No ves, no tiene directamente el ma.

**Juan Manuel Rios:** Hm. Sí, porque es la jugada básica, digamos.

**Fabio Argañaraz:** En cambio,

**Juan Manuel Rios:** Pero está bien,

**Fabio Argañaraz:** las otras sí tien,

**Juan Manuel Rios:** está bien.

**Fabio Argañaraz:** pero sí, este jueguito está está muy bueno.

### **01:20:29** {#01:20:29}

**Fabio Argañaraz:** Y ah, yo me acuerdo que estaba en Te lo paso así más o menos. ¿Ves?

**Juan Manuel Rios:** Pásame el link por WhatsApp porque gráficamente me gustó mucho.

**Fabio Argañaraz:** que de acá lo había descargado, pero bueno,

**Juan Manuel Rios:** Ahí, ahí tenés el juego directamente.

**Fabio Argañaraz:** ya claro.

**Juan Manuel Rios:** Oke.

**Fabio Argañaraz:** Walker había descargado. Pero sí, bueno, yo ya lo jugué hace bastantes años, no sé, acá 2013\.

**Juan Manuel Rios:** Pero está está bueno gráficamente.

**Fabio Argañaraz:** Sí, mira, de 2013 que tenga esos gráficos. Ya era 2014,

**Juan Manuel Rios:** Eh, olvídate, olvídate.

**Fabio Argañaraz:** eh. Ah, a ver si está F. que acá ya lo tienes mágica de

**Juan Manuel Rios:** Máica.

**Fabio Argañaraz:** que esta pida sube un montón de juegos demos lo busco bien y te lo pase,

**Juan Manuel Rios:** Bueno,

**Fabio Argañaraz:** pues seguramente

**Juan Manuel Rios:** yo me me lo escribo para tenerlo ya en limpio. Eh, ¿cuál es qué es lo que tengo que hacer yo? Eh, entonces tengo que eh pasar las cartas o primero querés las reglas, ¿no?

### **01:22:13** {#01:22:13}

**Fabio Argañaraz:** eh sí, sí que me pasé

**Juan Manuel Rios:** Entonces, eh, reglamentos en español o no en inglés, no. Reglamentos en inglés, eh, en formato PDF, ¿está bien? O Word.

**Fabio Argañaraz:** Eh, si es war mejor porque es más más fácil.

**Juan Manuel Rios:** Okay. Word, reglamentos en inglés,

**Fabio Argañaraz:** De ahí lo puedo

**Juan Manuel Rios:** Word. Eh, después las cartas en PNG y aparte un documento de texto con los atributos de las

**Fabio Argañaraz:** bien. Eh,

**Juan Manuel Rios:** cartas y ese documento de texto también en Word.

**Fabio Argañaraz:** eh, sí, si puedes evitar PDF mejor.

**Juan Manuel Rios:** Ah, bien, bien. No, así no hago nada en PDF. Entonces, esas tres cosas en los reglamentos en inglés en Word, las cartas en PNG, las cartas sin el texto, digamos, escribo sin texto ni atributos y el documento de texto con los atributos de las cartas en Word aparte.

**Fabio Argañaraz:** Claro.

**Juan Manuel Rios:** Mira, yo para darte fechas realísticas de cuándo voy a hacer esto, eh, como mínimo en una semana, no creo que lo hagan menos de una semana,

### **01:23:43** {#01:23:43}

**Fabio Argañaraz:** Ah, bien.

**Juan Manuel Rios:** eh, te sirve Eh,

**Fabio Argañaraz:** Sí, sí, por mí no hay problema. O sea, yo después tengo el el plazo de tiempo en se llama en abril y bueno, y Tamb. M eh tengo, creo que voy a tener que hacer una mudanza porque ya me dijo el dueño que que para marzo me parece que que va a tener que que desalojarme. Va, en realidad va a estar vendiendo el departamento, así que ya no lo va a alquilar más. Va en realidad los dueños dice que va, el que me alquila a mí es, ¿cómo se llama? un intermediario con el dueño. Eran dos dueños, murieron los dos y los hijos quieren vender dos.

**Juan Manuel Rios:** Ah,

**Fabio Argañaraz:** Así que eh

**Juan Manuel Rios:** pero ya ya tenés visto más o menos dónde ir o tenés que buscar

**Fabio Argañaraz:** vi un lugar que me gustó, pero bueno, estaba pensando que ahora ahora en diciembre me conviene más porque como voy a tener el aguinado y eso como que voy a tratar de de aprovechar ahora.

### **01:24:50**

**Juan Manuel Rios:** Ah, bueno,

**Fabio Argañaraz:** A ver.

**Juan Manuel Rios:** bueno. Sí, obviamente tus tiempos son tus tiempos, ¿viste? una mudanza es algo importante.

**Fabio Argañaraz:** Pero bueno, más que eso, como no voy a estar laborando porque, bueno, ahora tengo, como te dije, tengo algunas cositas que son la eh un tribunal, tengo que entregar una investigación, tengo que entregar eh ah bueno, tengo mesa de exámenes, pero más que eso no tengo no tengo mucho. Ya terminado las clases, así que estoy super relajado.

**Juan Manuel Rios:** De una, de una. Yo en una semana creo que sí voy a estar con esas tres cosas.

**Fabio Argañaraz:** Bueno, sí, más o menos si me puedes pasar el reglamento cuanto antes. Sí, más o menos lo voy viendo y ya voy armando el reglamento. ya pasándolo a limpio,

**Juan Manuel Rios:** Sí, sí, sí.

**Fabio Argañaraz:** creando algoritmo y después e cualquier cosa yo te voy haciendo algunas preguntas sobre ese reglamento, si hay algo que que esté ahí medio un gris que no entienda.

**Juan Manuel Rios:** Sí. Eh, mira, Elena ya me había había propuesto hacer unas pruebas con Antigravity y las hicimos con el reglamento en italiano y es

### **01:26:09** {#01:26:09}

**Fabio Argañaraz:** Ah.

**Juan Manuel Rios:** increíble lo que lo que llegó a entender. Las hicimos hace meses, no sé, de ella las hizo en su compu. Es increíble lo que llegó a entender porque entendió los combos posibles. Nosotros le dimos solo la lista de cartas, ¿no? ese texto, eh, no le dimos las imágenes, le dimos el texto con la con las cartas y los atributos, el mazo que cada uno le dimos los tres mazos y las reglas y entendió las mecánicas del juego, entendió el potencial de cada mazo, digamos, la jugada meta y le le hicimos simular matchup, ¿viste?, de gladiador contra gladiador, gladiador contra mago, gladiador contra Amazona, mago contra Amazonas y y lo simula,

**Fabio Argañaraz:** Mira.

**Juan Manuel Rios:** dice cuál es la fortaleza ahí donde se traba cada uno y encontró Bx también y St. mejoramos ya las reglas para cubrir los BS. Por ejemplo, dice, "No, hay una regla que cubre cuando sucede esto." Entonces me dice, "¿Qué es cómo cómo tengo que proceder? ¿Gana uno, gana el otro?

### **01:27:11** {#01:27:11}

**Juan Manuel Rios:** ¿Empatan o o no tiene que suceder esto?" Y bueno, todo eso ya lo ya hicimos una parte de de de limpiarlo, digamos, pero está todo en italiano. Ahora yo te voy a mandar todo eso en inglés y y se puede hacer lo mismo y después vos ya sabrás cómo eso. Ya sos es tu área, digamos, cómo proceder.

**Fabio Argañaraz:** Ah, bien. Dale, pásame eso. Va. Todo lo que todo lo que tengas. Sí. Eh, le metemos con los primeras dos mazos y a ver qué sale.

**Juan Manuel Rios:** de una, che. Eh, muchas gracias. Es es para mí un honor contar con tu presencia.

**Fabio Argañaraz:** A mí también me encanta poder colaborar con vos en un proyecto. Yo me acuerdo que hace mucho también teníamos la idea de de ver si podíamos colaborar en algo,

**Juan Manuel Rios:** Pero, ¿qué habíamos hecho juntos?

**Fabio Argañaraz:** pero bueno.

**Juan Manuel Rios:** Porque yo me acuerdo que cuando fuimos al Campus Party estaba Chaptea y eso, pero yo no colaboré tanto, no no me no me acuerdo haber hecho tanto.

### **01:28:16** {#01:28:16}

**Juan Manuel Rios:** Y otros proyectos que hicimos juntos no me acuerdo, la verdad. ¿Vos te acordas?

**Fabio Argañaraz:** La idea era decir, bueno, veamos si si podemos sacar algún proyecto adelante. Y bueno, después como que quedó ahí medio,

**Juan Manuel Rios:** Ah, porque yo los agregué al colegio de ingenieros, pero es como que no salió bien, ¿no? Algo pasó ahí.

**Fabio Argañaraz:** sí, pero es como que después no como que no sirvió. Es como que que si al final no me no me sirve nada,

**Juan Manuel Rios:** Eh,

**Fabio Argañaraz:** así que después me terminé dije,

**Juan Manuel Rios:** y y vos ahora, ¿cómo estás con el Colegio de Ingenieros? Este, ¿haces cosas con ellos o no? O haces por tu cuenta no más.

**Fabio Argañaraz:** eh no no nada en el colegio de ingenieros eh porque es como que yo veía que cada vez que vos queres hacer algo igual ellos te cobran por más que seas del colegio ingeniero. Pero, o sea, lo único que te sirve si en el lugar donde vos tenés que trabajar te piden la credencial, pero te la piden una vez cuando te contratan y después no te la piden más.

### **01:29:23** {#01:29:23}

**Juan Manuel Rios:** Claro,

**Fabio Argañaraz:** Y es como que si vos est pagando al pedo porque

**Juan Manuel Rios:** eso yo nunca le entendí la la finalidad, pero yo también me salí por eso, digamos.

**Fabio Argañaraz:** claro, porque si vas a terminar pagando todo lo que usas del Colegio Ingeniero, te sale más barato. Capaz que si lo usas todos los meses, o todas las semanas, no sé, ahí tenés que estar bien la cuenta para ver cuándo te sale a cuenta utilizar, pagar todo el año que pagarlo y pagar el costo completo cuando lo quieras utilizar, poder utilizarlo lo puedes utilizar igual. M.

**Juan Manuel Rios:** Sí, sí, sí, sí. De una, ¿eh? Bueno, qué lindo, qué lindo,

**Fabio Argañaraz:** Sí.

**Juan Manuel Rios:** Fabio, ¿eh?

**Fabio Argañaraz:** Así que bueno,

**Juan Manuel Rios:** Le metamos, le metamos.

**Fabio Argañaraz:** le metamos y bueno, cuanto cuanto antes pasarme las reglas, así más o menos veo y voy armando una arquitectura y voy viendo que ando.

**Juan Manuel Rios:** Dale, dale. Entonces empiezo por las reglas y apenas te las tenga, te aviso y ya las puedo cargar.

### **01:30:30**

**Fabio Argañaraz:** Dale, dale. Eh, si podés. V las en italiano, ¿no? Bueno, si podés. al inglés mejor así leo más fácil en

**Juan Manuel Rios:** Sí, sí,

**Fabio Argañaraz:** inglés nos entiende un

**Juan Manuel Rios:** sí, sí, sí, sí. No, está bueno. En inglés es global,

**Fabio Argañaraz:** poco,

**Juan Manuel Rios:** digamos.

**Fabio Argañaraz:** pero como que me pierdo un poco en el medio. En cambio, si el hacer la traducción al inglés sirve para después hacerle la traducción limpia, lo otro y todo.

**Juan Manuel Rios:** Sí, sí, de buena. Meta Fabio, quedamos así, seguimos en contacto. Entonces, gracias por esta gran colaboración.

**Fabio Argañaraz:** Dale, igualmente, gracias por la propuesta.

**Juan Manuel Rios:** Dale,

**Fabio Argañaraz:** Está buení.

**Juan Manuel Rios:** dale. Nos estamos viendo.

**Fabio Argañaraz:** Nos vemos. Ah, veo pasarte la grabación también.

**Juan Manuel Rios:** Ah, sí, sí, pásame, pásame. Está bueno. Me queda como un una reliquia, ¿viste? Porque está bueno, está bueno. Pásame cuando puedas.

**Fabio Argañaraz:** Sería bueno y

**Juan Manuel Rios:** Bueno, mientras tanto yo ya salgo.

**Fabio Argañaraz:** dale.

**Juan Manuel Rios:** Dale,

**Fabio Argañaraz:** Mucho gusto.

**Juan Manuel Rios:** nos vemos.

### **La transcripción finalizó después de 01:31:40**

*Esta transcripción editable se generó por computadora y puede contener errores. Los usuarios también pueden cambiar el texto después de que se cree.*