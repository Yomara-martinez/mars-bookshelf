<?php
$path=parse_url($_SERVER['REQUEST_URI'],PHP_URL_PATH);
if(!str_starts_with($path,'/api/')) return false;
header('Content-Type: application/json');
ini_set('session.use_strict_mode','1');session_set_cookie_params(['httponly'=>true,'samesite'=>'Strict','path'=>'/']);session_start();
function out($v,$status=200){http_response_code($status);echo json_encode($v);exit;}
function fail($s,$status=400){out(['error'=>$s],$status);}
function need($condition,$message='Invalid input'){if(!$condition)fail($message);}
function userId(){if(!isset($_SESSION['user']))fail('Please log in first',401);return $_SESSION['user']['id'];}
function admin(){if(empty($_SESSION['admin']))fail('Admin login required',401);}
function loginUser($u){session_regenerate_id(true);unset($u['password_hash']);$_SESSION=['user'=>$u];out($u);}
function integer($v,$min,$max){return is_int($v)&&$v>=$min&&$v<=$max;}
try{
require __DIR__.'/db.php';
$m=$_SERVER['REQUEST_METHOD'];$p=substr($path,5);$b=json_decode(file_get_contents('php://input'),true)??[];
if($m==='GET'&&$p==='products')out(q('SELECT * FROM products WHERE active ORDER BY id')->fetchAll());
if($m==='GET'&&$p==='me')out(['user'=>$_SESSION['user']??null,'admin'=>!empty($_SESSION['admin'])]);
if($m==='POST'&&$p==='logout'){$_SESSION=[];session_destroy();out(['ok'=>true]);}
if($m==='POST'&&$p==='login'){if(empty($config['admin_password'])||$config['admin_password']==='CHANGE_ME'||!hash_equals($config['admin_password'],(string)($b['password']??'')))fail('Invalid admin password',401);session_regenerate_id(true);$_SESSION=['admin'=>true];out(['ok'=>true]);}
if($m==='POST'&&in_array($p,['register','customer-login'])){
$email=strtolower(trim((string)($b['email']??'')));$password=$b['password']??'';need(filter_var($email,FILTER_VALIDATE_EMAIL)&&is_string($password)&&strlen($password)>=8&&strlen($password)<=72,'Enter valid email and password (8–72 bytes)');
if($p==='register'){$name=trim((string)($b['name']??''));need($name!==''&&strlen($name)<=100);$u=q('INSERT INTO users(name,email,password_hash) VALUES(?,?,?) ON CONFLICT(email) DO NOTHING RETURNING id,name,email',[$name,$email,password_hash($password,PASSWORD_DEFAULT)])->fetch();if(!$u)fail('Email already registered',409);loginUser($u);}
$u=q('SELECT * FROM users WHERE email=?',[$email])->fetch();if(!$u||!password_verify($password,$u['password_hash']))fail('Invalid email or password',401);loginUser($u);}
if($p==='saved'){$id=userId();if($m==='GET'){$w=q('SELECT product_id FROM wishlist WHERE user_id=?',[$id])->fetchAll(PDO::FETCH_COLUMN);$c=q('SELECT product_id,quantity FROM cart_items WHERE user_id=?',[$id])->fetchAll(PDO::FETCH_KEY_PAIR);out(['wishlist'=>$w,'cart'=>(object)$c]);}if($m==='PUT'){$w=$b['wishlist']??null;$c=$b['cart']??null;need(is_array($w)&&is_array($c)&&count($w)<=1000&&count($c)<=1000);foreach($w as $v)need(integer($v,1,2147483647));foreach($c as $k=>$v)need(ctype_digit((string)$k)&&integer($v,1,100));$db->beginTransaction();q('SELECT id FROM users WHERE id=? FOR UPDATE',[$id]);q('DELETE FROM wishlist WHERE user_id=?',[$id]);q('DELETE FROM cart_items WHERE user_id=?',[$id]);foreach(array_unique($w) as $v)q('INSERT INTO wishlist SELECT ?,id FROM products WHERE id=? AND active',[$id,$v]);foreach($c as $k=>$v)q('INSERT INTO cart_items SELECT ?,id,? FROM products WHERE id=? AND active',[$id,$v,$k]);$db->commit();out(['ok'=>true]);}}
if($m==='GET'&&$p==='my-orders')out(q('SELECT id,total,created_at FROM orders WHERE user_id=? ORDER BY id DESC',[userId()])->fetchAll());
if($m==='POST'&&$p==='products'){admin();foreach(['name','description','category'] as $k)need(is_string($b[$k]??null)&&trim($b[$k])!=='');need(integer($b['price']??null,0,10000000)&&integer($b['stock']??null,0,1000000));out(q('INSERT INTO products(name,description,category,price,stock,image_url) VALUES(?,?,?,?,?,?) RETURNING *',[$b['name'],$b['description'],$b['category'],$b['price'],$b['stock'],$b['image_url']??''])->fetch());}
if(preg_match('~^products/(\d+)$~',$p,$match)){admin();if($m==='DELETE')q('UPDATE products SET active=false WHERE id=?',[$match[1]]);elseif($m==='PATCH'){need(integer($b['stock']??null,0,1000000));q('UPDATE products SET stock=? WHERE id=? AND active',[$b['stock'],$match[1]]);}else fail('Not found',404);out(['ok'=>true]);}
if($m==='POST'&&$p==='orders'){
$name=trim((string)($b['name']??''));$email=$b['email']??'';$items=$b['items']??null;need($name!==''&&filter_var($email,FILTER_VALIDATE_EMAIL)&&is_array($items)&&count($items)>0&&count($items)<=100);$seen=[];foreach($items as $i){need(integer($i['id']??null,1,2147483647)&&integer($i['quantity']??null,1,100)&&!isset($seen[$i['id']]));$seen[$i['id']]=true;}usort($items,fn($a,$b)=>$a['id']<=>$b['id']);$db->beginTransaction();$subtotal=0;$lines=[];foreach($items as $i){$book=q('SELECT * FROM products WHERE id=? AND active FOR UPDATE',[$i['id']])->fetch();if(!$book||$book['stock']<$i['quantity']){$db->rollBack();fail('Insufficient stock',409);}$subtotal+=$book['price']*$i['quantity'];$lines[]=[$book['id'],$book['name'],$i['quantity'],$book['price']];q('UPDATE products SET stock=stock-? WHERE id=?',[$i['quantity'],$book['id']]);}$tax=(int)round($subtotal*8875/100000);$uid=$_SESSION['user']['id']??null;$order=q('INSERT INTO orders(customer_name,customer_email,subtotal,tax,total,user_id) VALUES(?,?,?,?,?,?) RETURNING *',[$name,$email,$subtotal,$tax,$subtotal+$tax,$uid])->fetch();foreach($lines as $l)q('INSERT INTO order_items VALUES(?,?,?,?,?)',[$order['id'],...$l]);if($uid)q('DELETE FROM cart_items WHERE user_id=?',[$uid]);$db->commit();$sent=false;
try {
    if (!empty($config['emailjs_service_id']) && !empty($config['emailjs_template_id']) && !empty($config['emailjs_public_key']) && !empty($config['emailjs_private_key']) && !empty($config['admin_email'])) {
        $money = fn($n) => number_format($n / 100, 2, '.', '');
        $orderItems = [];
        $orderDetails = '';
        foreach ($lines as $l) {
            $orderItems[] = ['name'=>$l[1], 'units'=>$l[2], 'price'=>$money($l[2]*$l[3])];
            $orderDetails .= $l[1].' x '.$l[2].' - $'.$money($l[2]*$l[3])."\n";
        }
        $payload = [
            'service_id'=>$config['emailjs_service_id'],
            'template_id'=>$config['emailjs_template_id'],
            'user_id'=>$config['emailjs_public_key'],
            'accessToken'=>$config['emailjs_private_key'],
            'template_params'=>[
                'email'=>$config['admin_email'], 'order_id'=>$order['id'],
                'customer_name'=>$name, 'customer_email'=>$email,
                'orders'=>$orderItems, 'order_items'=>$orderDetails, 'items'=>$orderDetails,
                'subtotal'=>$money($subtotal), 'tax'=>$money($tax), 'total'=>$money($subtotal+$tax),
                'cost'=>['shipping'=>'0.00','tax'=>$money($tax),'total'=>$money($subtotal+$tax)]
            ]
        ];
        $ch = curl_init('https://api.emailjs.com/api/v1.0/email/send');
        curl_setopt_array($ch, [CURLOPT_POST=>true, CURLOPT_RETURNTRANSFER=>true, CURLOPT_TIMEOUT=>15, CURLOPT_HTTPHEADER=>['Content-Type: application/json'], CURLOPT_POSTFIELDS=>json_encode($payload)]);
        $response = curl_exec($ch);
        $status = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $sent = $response !== false && $status === 200;
        if (!$sent) error_log('EmailJS failed. HTTP status: '.$status.' Response: '.substr((string)$response,0,500).' cURL error: '.curl_error($ch));
        unset($ch);
    }
} catch (Throwable $e) {
    error_log('Email failed: '.$e->getMessage());
}
out(['order'=>$order,'emailSent'=>$sent]);
}
fail('Not found',404);
}catch(Throwable $e){if(isset($db)&&$db->inTransaction())$db->rollBack();error_log($e->getMessage());fail('Server error; check terminal and database configuration',500);}
